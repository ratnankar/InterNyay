package com.internyay.service;

import com.internyay.util.ProfileImages;
import com.internyay.dto.*;
import com.internyay.entity.LoginLog.Method;
import com.internyay.entity.User;
import com.internyay.repository.UserRepository;
import com.internyay.security.JwtUtils;
import com.internyay.exception.TooManyAttemptsException;
import com.internyay.util.Emails;
import com.internyay.util.PasswordPolicy;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class AuthService implements UserDetailsService {

    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int CODE_LENGTH = 10;

    static final String CHOOSE_ACCOUNT_MESSAGE =
            "This email has both an advocate and an associate account — choose which one to sign in to";

    static final String PHONE_REQUIRED_MESSAGE = "Phone number is required to create your account";

    private final SecureRandom random = new SecureRandom();

    private final com.internyay.security.LoginAttemptLimiter loginLimiter =
            new com.internyay.security.LoginAttemptLimiter(10, java.time.Duration.ofMinutes(15), java.time.Duration.ofMinutes(15));

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;
    private final AccountPurgeService accountPurgeService;
    private final OtpService otpService;
    private final QrCodeService qrCodeService;
    private final GoogleTokenVerifier googleVerifier;
    private final PlanService planService;
    private final LoginLogService loginLog;

    private final String dummyHash;

    public AuthService(UserRepository userRepo,
                       PasswordEncoder passwordEncoder,
                       JwtUtils jwtUtils,
                       AccountPurgeService accountPurgeService,
                       OtpService otpService,
                       QrCodeService qrCodeService,
                       GoogleTokenVerifier googleVerifier,
                       PlanService planService,
                       LoginLogService loginLog) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtils = jwtUtils;
        this.accountPurgeService = accountPurgeService;
        this.otpService = otpService;
        this.qrCodeService = qrCodeService;
        this.googleVerifier = googleVerifier;
        this.planService = planService;
        this.loginLog = loginLog;
        this.dummyHash = passwordEncoder.encode("internyay-timing-equaliser");
    }

    @Override
    public UserDetails loadUserByUsername(String accountId) throws UsernameNotFoundException {

        Long id;
        try {
            id = Long.valueOf(accountId);
        } catch (NumberFormatException e) {
            throw new UsernameNotFoundException("Unknown account: " + accountId);
        }

        User user = userRepo.findById(id)
                .orElseThrow(() -> new UsernameNotFoundException("Unknown account: " + accountId));

        return toUserDetails(user);
    }

    private UserDetails toUserDetails(User user) {

        String role = (user.getRole() == null || user.getRole().isBlank())
                ? User.ADVOCATE
                : user.getRole().toUpperCase();

        boolean enabled = !Boolean.FALSE.equals(user.getActive());

        if (user.isAssociate()) {
            User adv = user.getAdvocate();
            enabled = enabled && adv != null && !Boolean.FALSE.equals(adv.getActive());
        }
        if (user.getCorporate() != null) {
            enabled = enabled && !Boolean.FALSE.equals(user.getCorporate().getActive());
        }

        return org.springframework.security.core.userdetails.User
                .withUsername(String.valueOf(user.getId()))
                .password(user.getPassword())
                .disabled(!enabled)
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_" + role)))
                .build();
    }

    public LoginResponse login(LoginRequest req) {

        User user;
        try {
            user = authenticate(req);
        } catch (BadCredentialsException e) {
            loginLog.failure(Method.PASSWORD, null, Emails.normalize(req.getEmail()), req.getAccountType(), "Wrong email or password");
            throw e;
        } catch (TooManyAttemptsException e) {
            loginLog.failure(Method.PASSWORD, null, Emails.normalize(req.getEmail()), req.getAccountType(), "Blocked after too many failed attempts");
            throw e;
        }

        return completeLogin(user, Method.PASSWORD);
    }

    private LoginResponse completeLogin(User user, Method method) {

        boolean reactivated = reactivateIfSelfDeactivated(user);

        UserDetails ud = toUserDetails(user);
        if (!ud.isEnabled()) {
            loginLog.failure(method, user, user.getEmail(), user.getRole(), "Account deactivated");
            throw new DisabledException("This account has been deactivated");
        }

        ensureAdvocateCode(user);

        user.setLastLoginAt(java.time.LocalDateTime.now());
        userRepo.save(user);
        loginLog.success(user, method);

        return LoginResponse.builder()
                .token(jwtUtils.generateToken(ud))
                .user(UserDto.fromSelf(user, qrCodeService.resolve(user.getQrCodeId())))
                .reactivated(reactivated)
                .build();
    }

    private boolean reactivateIfSelfDeactivated(User user) {

        if (!Boolean.TRUE.equals(user.getSelfDeactivated()) || !Boolean.FALSE.equals(user.getActive())) {
            return false;
        }

        user.setActive(true);
        user.setSelfDeactivated(false);
        userRepo.save(user);
        return true;
    }

    private User authenticate(LoginRequest req) {

        String email = Emails.normalize(req.getEmail());
        loginLimiter.check(email);
        String type  = req.getAccountType() == null ? "" : req.getAccountType().trim().toUpperCase();

        List<String> roles = switch (type) {
            case "ADVOCATE"  -> List.of(User.ADVOCATE);
            case "ASSOCIATE" -> List.of(User.ASSOCIATE);
            case "ADMIN"     -> List.of(User.ADMIN);
            default          -> List.of(User.ADVOCATE, User.ASSOCIATE);
        };

        boolean emailKnown = false;
        List<User> matches = new java.util.ArrayList<>();

        for (String role : roles) {
            User candidate = userRepo.findByEmailAndRole(email, role).orElse(null);
            if (candidate == null) continue;

            emailKnown = true;
            if (passwordEncoder.matches(req.getPassword(), candidate.getPassword())) {
                matches.add(candidate);
            }
        }

        if (matches.size() > 1) {
            throw new IllegalArgumentException(CHOOSE_ACCOUNT_MESSAGE);
        }
        if (matches.size() == 1) {
            loginLimiter.reset(email);
            return matches.get(0);
        }

        if (!emailKnown) {
            passwordEncoder.matches(req.getPassword(), dummyHash);
        }

        loginLimiter.fail(email);
        throw new BadCredentialsException("Invalid email or password");
    }

    public LoginResponse register(RegisterRequest req) {

        if (req.getPassword() == null || !req.getPassword().equals(req.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match");
        }
        PasswordPolicy.require(req.getPassword(), req.getEmail());

        String email = Emails.normalize(req.getEmail());
        boolean associate = "ASSOCIATE".equalsIgnoreCase(req.getAccountType());
        boolean corporate = "CORPORATE".equalsIgnoreCase(req.getAccountType());
        String role = associate ? User.ASSOCIATE : User.ADVOCATE;

        otpService.requireVerified(email);

        if (userRepo.existsByEmailAndRole(email, User.ADMIN)) {
            throw new IllegalArgumentException("Email already in use");
        }
        if (userRepo.existsByEmailAndRole(email, role)) {
            throw new IllegalArgumentException(associate
                    ? "An associate account already exists for this email"
                    : "An advocate account already exists for this email");
        }

        User advocate = associate ? resolveAdvocate(email, req.getAdvocateCode()) : null;

        User user = User.builder()
                .name(req.getName())
                .email(email)
                .password(passwordEncoder.encode(req.getPassword()))
                .phone(req.getPhone().trim())
                .barNo(req.getBarNo())
                .specialization(com.internyay.util.Specializations.clean(req.getSpecialization()))
                .role(role)
                .advocate(advocate)
                .advocateCode(associate ? null : newCode())
                .corporateAccount(corporate)
                .active(true)
                .build();

        try {
            User saved = userRepo.save(user);
            otpService.consume(email);

            return completeLogin(userRepo.findById(saved.getId()).orElse(saved), Method.PASSWORD);
        } catch (DataIntegrityViolationException e) {
            throw new IllegalArgumentException(associate
                    ? "An associate account already exists for this email"
                    : "An advocate account already exists for this email");
        }
    }

    private User resolveAdvocate(String associateEmail, String rawCode) {

        String code = normaliseCode(rawCode);
        if (code.isEmpty()) {
            throw new IllegalArgumentException("Advocate code is required for an associate account");
        }

        User advocate = userRepo.findByAdvocateCode(code)
                .filter(a -> a.isAdvocate() && !Boolean.FALSE.equals(a.getActive()))
                .orElseThrow(() -> new IllegalArgumentException("Invalid advocate code"));

        if (advocate.getEmail().equalsIgnoreCase(associateEmail)) {
            throw new IllegalArgumentException(
                    "An associate account cannot be linked to your own advocate account");
        }
        planService.assertAssociateSeat(advocate);
        return advocate;
    }

    public LoginResponse googleLogin(GoogleLoginRequest req) {

        GoogleTokenVerifier.GoogleIdentity google = googleVerifier.verify(req.getIdToken());
        String email = Emails.normalize(google.email());
        String type  = req.getAccountType() == null ? "" : req.getAccountType().trim().toUpperCase();

        List<String> roles = switch (type) {
            case "ADVOCATE"  -> List.of(User.ADVOCATE);
            case "ASSOCIATE" -> List.of(User.ASSOCIATE);
            case ""          -> List.of(User.ADVOCATE, User.ASSOCIATE);
            default          -> throw new IllegalArgumentException("Google sign-in is not available for that account type");
        };

        List<User> found = new java.util.ArrayList<>();
        for (String role : roles) {
            userRepo.findByEmailAndRole(email, role).ifPresent(found::add);
        }

        if (found.size() > 1) {
            throw new IllegalArgumentException(CHOOSE_ACCOUNT_MESSAGE);
        }

        if (found.isEmpty()) {
            loginLog.failure(Method.GOOGLE, null, email, type, "No account for this Google email");
            boolean wantsAdvocate  = "ADVOCATE".equals(type);
            boolean wantsAssociate = "ASSOCIATE".equals(type);
            if (wantsAdvocate && userRepo.existsByEmailAndRole(email, User.ASSOCIATE)) {
                throw new NoSuchElementException(
                        email + " has an associate account, not an advocate account — choose Associate to sign in");
            }
            if (wantsAssociate && userRepo.existsByEmailAndRole(email, User.ADVOCATE)) {
                throw new NoSuchElementException(
                        email + " has an advocate account, not an associate account — choose Advocate to sign in");
            }
            throw new NoSuchElementException(
                    "No InterNyay account uses " + email + " yet — open the Register tab to create one");
        }

        User user = found.get(0);

        linkGoogleIdentity(user, google);
        return completeLogin(user, Method.GOOGLE);
    }

    public LoginResponse googleRegister(GoogleRegisterRequest req) {

        GoogleTokenVerifier.GoogleIdentity google = googleVerifier.verify(req.getIdToken());
        String email = Emails.normalize(google.email());

        boolean associate = "ASSOCIATE".equalsIgnoreCase(req.getAccountType());
        boolean corporate = "CORPORATE".equalsIgnoreCase(req.getAccountType());
        String role = associate ? User.ASSOCIATE : User.ADVOCATE;

        if (userRepo.existsByEmailAndRole(email, User.ADMIN)) {
            throw new IllegalArgumentException("Email already in use");
        }
        User existing = userRepo.findByEmailAndRole(email, role).orElse(null);
        if (existing != null) {
            return signInExisting(existing, google);
        }

        if (req.getPhone() == null || req.getPhone().isBlank()) {
            throw new IllegalArgumentException(PHONE_REQUIRED_MESSAGE);
        }

        User advocate = associate ? resolveAdvocate(email, req.getAdvocateCode()) : null;

        User user = User.builder()
                .name(google.name())
                .email(email)
                .password(passwordEncoder.encode(unguessableSecret()))
                .passwordSet(false)
                .googleId(google.subject())
                .phone(req.getPhone().trim())
                .barNo(req.getBarNo())
                .specialization(associate ? null : com.internyay.util.Specializations.clean(req.getSpecialization()))
                .role(role)
                .advocate(advocate)
                .advocateCode(associate ? null : newCode())
                .corporateAccount(corporate)
                .active(true)
                .build();

        try {
            return completeLogin(userRepo.save(user), Method.GOOGLE);
        } catch (DataIntegrityViolationException e) {
            User raced = userRepo.findByEmailAndRole(email, role).orElse(null);
            if (raced != null) {
                return signInExisting(raced, google);
            }
            throw new IllegalArgumentException(associate
                    ? "An associate account already exists for this email — sign in instead"
                    : "An advocate account already exists for this email — sign in instead");
        }
    }

    private LoginResponse signInExisting(User user, GoogleTokenVerifier.GoogleIdentity google) {
        linkGoogleIdentity(user, google);
        LoginResponse res = completeLogin(user, Method.GOOGLE);
        res.setExistingAccount(true);
        return res;
    }

    private void linkGoogleIdentity(User user, GoogleTokenVerifier.GoogleIdentity google) {

        if (user.getGoogleId() == null || user.getGoogleId().isBlank()) {
            user.setGoogleId(google.subject());
            return;
        }
        if (!user.getGoogleId().equals(google.subject())) {
            throw new IllegalArgumentException("This account is linked to a different Google account");
        }
    }

    private String unguessableSecret() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public UserDto me(Long accountId) {
        User user = userRepo.findById(accountId).orElseThrow();
        ensureAdvocateCode(user);
        return UserDto.fromSelf(user, qrCodeService.resolve(user.getQrCodeId()));
    }

    public UserDto updateProfile(Long accountId, UpdateProfileRequest req) {

        User user = userRepo.findById(accountId).orElseThrow();

        if (req.getName()           != null) user.setName(req.getName());
        if (req.getPhone()          != null) user.setPhone(req.getPhone());
        if (req.getBarNo()          != null) user.setBarNo(req.getBarNo());
        if (req.getSpecialization() != null) user.setSpecialization(com.internyay.util.Specializations.clean(req.getSpecialization()));
        if (req.getChamber()        != null) user.setChamber(req.getChamber());
        if (req.getProfilePicture() != null) user.setProfilePicture(ProfileImages.check(req.getProfilePicture()));
        if (req.getUpiId()          != null) user.setUpiId(req.getUpiId());
        if (req.getQrImage()        != null) {
            user.setQrCodeId(req.getQrImage().isBlank()
                    ? null
                    : qrCodeService.store(user.getId(), req.getQrImage()));
        }

        if (req.getPassword() != null && !req.getPassword().isBlank()) {

            if (!user.hasPassword()) throw new IllegalArgumentException(User.NO_PASSWORD_MESSAGE);

            String oldPassword = req.getOldPassword();
            if (oldPassword == null || oldPassword.isBlank()
                    || !passwordEncoder.matches(oldPassword, user.getPassword())) {
                throw new IllegalArgumentException("Current password is incorrect");
            }

            PasswordPolicy.require(req.getPassword(), user.getEmail());
            user.setPassword(passwordEncoder.encode(req.getPassword()));
            user.setPasswordChangedAt(java.time.LocalDateTime.now());
        }

        User saved = userRepo.save(user);
        return UserDto.fromSelf(saved, qrCodeService.resolve(saved.getQrCodeId()));
    }

    public UserDto setInitialPassword(Long accountId, SetPasswordRequest req) {

        User user = userRepo.findById(accountId)
                .orElseThrow(() -> new NoSuchElementException("Account not found"));

        if (user.hasPassword()) {
            throw new IllegalArgumentException("This account already has a password. Use Change Password instead.");
        }

        PasswordPolicy.require(req.getPassword(), user.getEmail());

        if (!req.getPassword().equals(req.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match");
        }

        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setPasswordSet(true);
        user.setPasswordChangedAt(java.time.LocalDateTime.now());

        User saved = userRepo.save(user);
        return UserDto.fromSelf(saved, qrCodeService.resolve(saved.getQrCodeId()));
    }

    @Transactional
    public void deactivateAccount(Long accountId, String password) {

        User user = confirmedSelfServiceAccount(accountId, password);

        user.setActive(false);
        user.setSelfDeactivated(true);
        userRepo.save(user);
    }

    @Transactional
    public void deleteAccount(Long accountId, String password) {

        User user = confirmedSelfServiceAccount(accountId, password);

        if (user.isAssociate()) {
            qrCodeService.deleteForUser(user.getId());
            userRepo.delete(user);
            return;
        }

        accountPurgeService.purge(user);
    }

    private User confirmedSelfServiceAccount(Long accountId, String password) {

        User user = userRepo.findById(accountId)
                .orElseThrow(() -> new NoSuchElementException("Account not found"));

        if (user.isAdmin()) {
            throw new IllegalArgumentException(
                    "Administrator accounts cannot be deactivated or deleted from the profile page");
        }

        if (!user.hasPassword()) throw new IllegalArgumentException(User.NO_PASSWORD_MESSAGE);

        if (password == null || !passwordEncoder.matches(password, user.getPassword())) {
            throw new IllegalArgumentException("Incorrect password");
        }

        return user;
    }

    @Transactional(readOnly = true)
    public List<AssociateDto> associatesOf(Long advocateId) {
        return userRepo.findByAdvocate_IdOrderByCreatedAtDesc(advocateId).stream()
                .map(a -> AssociateDto.from(a, qrCodeService.resolve(a.getQrCodeId())))
                .toList();
    }

    @Transactional
    public void removeAssociate(Long advocateId, Long associateId) {

        User associate = userRepo.findById(associateId)
                .filter(u -> u.isAssociate()
                        && u.getAdvocate() != null
                        && u.getAdvocate().getId().equals(advocateId))
                .orElseThrow(() -> new NoSuchElementException("Associate not found"));

        qrCodeService.deleteForUser(associate.getId());
        userRepo.delete(associate);
    }

    public void ensureAdvocateCode(User user) {
        if (user.isAdvocate() && (user.getAdvocateCode() == null || user.getAdvocateCode().isBlank())) {
            user.setAdvocateCode(newCode());
            userRepo.save(user);
        }
    }

    private String newCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder sb = new StringBuilder(CODE_LENGTH);
            for (int i = 0; i < CODE_LENGTH; i++) {
                sb.append(CODE_ALPHABET.charAt(random.nextInt(CODE_ALPHABET.length())));
            }
            String code = sb.toString();
            if (!userRepo.existsByAdvocateCode(code)) return code;
        }
        throw new IllegalStateException("Could not generate a unique advocate code — please try again");
    }

    static String normaliseCode(String raw) {
        return raw == null ? "" : raw.toUpperCase().replaceAll("[^A-Z0-9]", "");
    }
}
