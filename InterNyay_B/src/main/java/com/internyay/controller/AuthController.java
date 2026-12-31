package com.internyay.controller;

import com.internyay.dto.*;
import com.internyay.service.AuthService;
import com.internyay.service.EmailChangeService;
import com.internyay.service.LoginLogService;
import com.internyay.service.OtpService;
import com.internyay.service.PasswordResetService;
import com.internyay.service.TransactionPinService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final AuthHelper authHelper;
    private final OtpService otpService;
    private final PasswordResetService passwordResetService;
    private final EmailChangeService emailChangeService;
    private final TransactionPinService transactionPinService;
    private final LoginLogService loginLogService;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest req) {
        return ResponseEntity.ok(authService.login(req));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        loginLogService.logout(authHelper.currentAccount());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/google/login")
    public ResponseEntity<LoginResponse> googleLogin(@Valid @RequestBody GoogleLoginRequest req) {
        return ResponseEntity.ok(authService.googleLogin(req));
    }

    @PostMapping("/google/register")
    public ResponseEntity<LoginResponse> googleRegister(@Valid @RequestBody GoogleRegisterRequest req) {
        return ResponseEntity.ok(authService.googleRegister(req));
    }

    @PostMapping("/register/send-otp")
    public ResponseEntity<Map<String, String>> sendRegistrationOtp(@Valid @RequestBody SendOtpRequest req) {
        otpService.sendOtp(req.getEmail(), req.getName());
        return ResponseEntity.ok(Map.of("message", "Verification code sent"));
    }

    @PostMapping("/register/verify-otp")
    public ResponseEntity<Map<String, String>> verifyRegistrationOtp(@Valid @RequestBody VerifyOtpRequest req) {
        otpService.verifyOtp(req.getEmail(), req.getOtp());
        return ResponseEntity.ok(Map.of("message", "Email verified"));
    }

    @PostMapping("/register")
    public ResponseEntity<LoginResponse> register(@Valid @RequestBody RegisterRequest req) {
        return ResponseEntity.ok(authService.register(req));
    }

    @GetMapping("/me")
    public ResponseEntity<UserDto> me() {
        return ResponseEntity.ok(authService.me(authHelper.currentAccountId()));
    }

    @PutMapping("/me")
    public ResponseEntity<UserDto> updateMe(@Valid @RequestBody UpdateProfileRequest req) {
        return ResponseEntity.ok(authService.updateProfile(authHelper.currentAccountId(), req));
    }

    @PostMapping("/me/set-password")
    public ResponseEntity<UserDto> setPassword(@Valid @RequestBody SetPasswordRequest req) {
        return ResponseEntity.ok(authService.setInitialPassword(authHelper.currentAccountId(), req));
    }

    @PostMapping("/me/email/send-otp")
    public ResponseEntity<Map<String, String>> requestEmailChange(@Valid @RequestBody RequestEmailChangeRequest req) {
        emailChangeService.requestChange(authHelper.currentAccountId(), req);
        return ResponseEntity.ok(Map.of("message", "Verification code sent to the new email address"));
    }

    @PostMapping("/me/email/confirm")
    public ResponseEntity<UserDto> confirmEmailChange(@Valid @RequestBody ConfirmEmailChangeRequest req) {
        return ResponseEntity.ok(emailChangeService.confirmChange(authHelper.currentAccountId(), req));
    }

    @PostMapping("/txn-pin/verify")
    public ResponseEntity<Void> verifyTxnPin(@Valid @RequestBody TxnPinRequests.Verify req) {
        authHelper.requireNotAssociate();
        transactionPinService.verify(authHelper.currentAccountId(), req.getPin());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/txn-pin/change")
    public ResponseEntity<UserDto> changeTxnPin(@Valid @RequestBody TxnPinRequests.Change req) {
        authHelper.requireNotAssociate();
        return ResponseEntity.ok(transactionPinService.change(
                authHelper.currentAccountId(), req.getCurrentPin(), req.getNewPin()));
    }

    @PostMapping("/txn-pin/reset")
    public ResponseEntity<UserDto> resetTxnPin(@Valid @RequestBody TxnPinRequests.Reset req) {
        authHelper.requireNotAssociate();
        return ResponseEntity.ok(transactionPinService.resetWithPassword(
                authHelper.currentAccountId(), req.getPassword(), req.getGoogleIdToken(), req.getNewPin()));
    }

    @PostMapping("/forgot-password/send-otp")
    public ResponseEntity<Map<String, String>> sendForgotPasswordOtp(@Valid @RequestBody ForgotPasswordRequest req) {
        passwordResetService.sendOtp(req.getEmail(), req.getAccountType());
        return ResponseEntity.ok(Map.of("message", "If that account exists, a verification code has been sent"));
    }

    @PostMapping("/forgot-password/reset")
    public ResponseEntity<Map<String, String>> resetForgottenPassword(@Valid @RequestBody ResetPasswordRequest req) {
        passwordResetService.resetPassword(
                req.getEmail(), req.getAccountType(), req.getOtp(), req.getNewPassword(), req.getConfirmPassword());
        return ResponseEntity.ok(Map.of("message", "Password updated — please sign in"));
    }

    @PostMapping("/me/deactivate")
    public ResponseEntity<Void> deactivateMe(@Valid @RequestBody PasswordConfirmRequest req) {
        authService.deactivateAccount(authHelper.currentAccountId(), req.getPassword());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/me/delete")
    public ResponseEntity<Void> deleteMe(@Valid @RequestBody PasswordConfirmRequest req) {
        authService.deleteAccount(authHelper.currentAccountId(), req.getPassword());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/associates")
    public ResponseEntity<List<AssociateDto>> associates() {
        authHelper.requireNotAssociate();
        return ResponseEntity.ok(authService.associatesOf(authHelper.currentAccountId()));
    }

    @DeleteMapping("/associates/{id}")
    public ResponseEntity<Void> removeAssociate(@PathVariable Long id) {
        authHelper.requireNotAssociate();
        authService.removeAssociate(authHelper.currentAccountId(), id);
        return ResponseEntity.noContent().build();
    }
}
