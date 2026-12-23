package com.internyay.service;

import com.internyay.dto.CaseSearchQuery;
import com.internyay.scraper.CaptchaSolverClient;
import com.internyay.scraper.CaseSearchResultParser;
import com.internyay.scraper.CaseSearchResultParser.Section;
import com.internyay.scraper.CaseSearchRoutes;
import com.internyay.scraper.DistrictPortalClient;
import com.internyay.scraper.DistrictPortalClient.Option;
import com.internyay.scraper.DistrictPortalClient.PortalSession;
import lombok.extern.slf4j.Slf4j;
import org.jsoup.Jsoup;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
public class CaseSearchService {

    public record Step(String status, String sessionId, String captchaImage, String message, List<Section> sections) {}

    private record Held(Long userId, PortalSession session, String route, Map<String, String> form,
                        String captchaField, Instant created) {}

    private record Cached(List<Option> options, Instant created) {}

    private static final String PAGE = "casestatus/index";
    private static final Duration SESSION_LIFE = Duration.ofMinutes(3);
    private static final Duration OPTIONS_LIFE = Duration.ofHours(6);
    private static final int MAX_OPEN_PER_USER = 3;
    private static final int MAX_CACHED = 2000;
    private static final DateTimeFormatter PORTAL_DATE = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    private final DistrictPortalClient portal;
    private final CaptchaSolverClient solver;
    private final CaseSearchRoutes routes;
    private final Map<String, Held> open = new LinkedHashMap<>();
    private final Map<String, Cached> cache = new ConcurrentHashMap<>();

    public CaseSearchService(DistrictPortalClient portal, CaptchaSolverClient solver, CaseSearchRoutes routes) {
        this.portal = portal;
        this.solver = solver;
        this.routes = routes;
    }

    public List<Option> options(String type, String state, String district, String complex,
                                String establishment, String search) {
        require(state, "\\d{1,3}", "Select the state");
        String est = establishment == null ? "" : establishment;
        String term = search == null ? "" : search.trim();
        if (!"districts".equals(type)) require(district, "\\d{1,4}", "Select the district");
        if (!"districts".equals(type) && !"complexes".equals(type)) {
            require(complex, "[0-9A-Za-z@,]{1,200}", "Select the court complex");
            require(est, "\\d{0,6}", "Select the establishment");
        }
        if (term.length() > 100) throw new IllegalArgumentException("The search text is too long");

        String key = String.join("|", type, state, String.valueOf(district), String.valueOf(complex), est, term);
        Cached hit = cache.get(key);
        if (hit != null && hit.created().plus(OPTIONS_LIFE).isAfter(Instant.now())) return hit.options();

        List<Option> found;
        try {
            PortalSession session = portal.open(PAGE);
            found = switch (type) {
                case "districts" -> portal.districts(session, state);
                case "complexes" -> portal.complexes(session, state, district);
                case "establishments" -> portal.establishments(session, state, district, code(complex));
                case "caseTypes", "policeStations", "acts" -> lists(session, type, state, district, complex, est, term);
                default -> throw new IllegalArgumentException("Unknown list");
            };
        } catch (IOException e) {
            log.warn("eCourts list {} could not be read: {}", type, e.getMessage());
            throw new IllegalArgumentException("Could not reach eCourts right now, try again in a moment");
        }
        found = found.stream().filter(o -> !o.value().equals("0")).toList();
        if (!found.isEmpty()) {
            if (cache.size() >= MAX_CACHED) cache.clear();
            cache.put(key, new Cached(found, Instant.now()));
        }
        return found;
    }

    private List<Option> lists(PortalSession session, String type, String state, String district, String complex,
                               String establishment, String term) throws IOException {
        select(session, state, district, complex, establishment);
        Map<String, String> form = location(state, district, complex, establishment);
        String route;
        if (type.equals("caseTypes")) {
            route = "casestatus/fillCaseType";
            form.put("search_type", "c_no");
        } else if (type.equals("policeStations")) {
            route = routes.fill(session, "Police", "casestatus/fillPoliceStation");
        } else {
            route = routes.fill(session, "ActType", "casestatus/fillActType");
            form.put("search_act", term);
        }
        String body = portal.call(session, route, form);
        String html = portal.texts(body).stream()
                .filter(v -> v.toLowerCase().contains("<option"))
                .findFirst().orElse("");
        return Jsoup.parseBodyFragment(html).select("option").stream()
                .filter(o -> !o.attr("value").isBlank())
                .map(o -> new Option(o.attr("value").trim(), o.text().trim()))
                .toList();
    }

    public Step start(Long userId, CaseSearchQuery query) {
        Map<String, String> fields = query.fields() == null ? Map.of() : query.fields();
        String establishment = query.establishment() == null ? "" : query.establishment();
        Map<String, String> form = new LinkedHashMap<>();
        String function;
        String fallback;

        switch (query.type()) {
            case "party" -> {
                function = "submit_party_name";
                fallback = "casestatus/submitPartyName";
                form.put("petres_name", minLength(fields, "name", "Enter at least 3 characters of the party name"));
                form.put("rgyearP", year(fields, "year", true));
                form.put("case_status", status(fields, true));
            }
            case "caseNumber" -> {
                function = "submitCaseNo";
                fallback = "casestatus/submitCaseNo";
                String number = match(fields, "number", "\\d{1,7}", "Enter the case number");
                form.put("case_type", match(fields, "caseType", "[^\\s]{1,40}", "Select the case type"));
                form.put("search_case_no", number);
                form.put("case_no", number);
                form.put("rgyear", year(fields, "year", true));
            }
            case "filingNumber" -> {
                function = "submit_filing_no";
                fallback = "casestatus/submitFilingNo";
                form.put("filing_no", match(fields, "number", "\\d{1,7}", "Enter the filing number"));
                form.put("filyear", year(fields, "year", true));
            }
            case "advocate" -> {
                function = "submit_adv_name";
                fallback = "casestatus/submitAdvName";
                advocate(fields, form);
            }
            case "fir" -> {
                function = "submitFirNumber";
                fallback = "casestatus/submitFirNo";
                form.put("police_st_code", match(fields, "policeStation", ".{1,60}", "Select the police station"));
                form.put("fir_no", match(fields, "number", "[0-9A-Za-z/-]{0,15}", "Enter a valid FIR number"));
                form.put("firyear", year(fields, "year", false));
                form.put("case_status", status(fields, true));
            }
            case "act" -> {
                function = "submitAct";
                fallback = "casestatus/submitAct";
                form.put("actcode", match(fields, "act", "[^\\s]{1,40}", "Select the act"));
                form.put("under_sec", match(fields, "section", "[0-9A-Za-z(), ./-]{0,15}", "Enter a valid section"));
                form.put("case_status", status(fields, false));
            }
            case "caseType" -> {
                function = "submitCaseType";
                fallback = "casestatus/submit_case_type";
                form.put("case_type_1", match(fields, "caseType", "[^\\s]{1,40}", "Select the case type"));
                form.put("search_year", year(fields, "year", true));
                form.put("case_status", status(fields, false));
            }
            default -> throw new IllegalArgumentException("Unknown search type");
        }
        form.putAll(location(query.state(), query.district(), query.complex(), establishment));

        Held held;
        byte[] image;
        try {
            PortalSession session = session(query.state());
            select(session, query.state(), query.district(), query.complex(), establishment);
            String route = routes.submit(session, function, fallback);
            held = new Held(userId, session, route, form, captchaField(query.type()), Instant.now());
            image = portal.captcha(session);
        } catch (IOException | RuntimeException e) {
            log.warn("eCourts {} search could not be started: {}", query.type(), e.getMessage());
            throw new IllegalArgumentException("Could not reach eCourts right now, try again in a moment");
        }

        String id = UUID.randomUUID().toString();
        synchronized (open) {
            List<String> mine = new ArrayList<>(open.entrySet().stream()
                    .filter(e -> e.getValue().userId().equals(userId)).map(Map.Entry::getKey).toList());
            while (mine.size() >= MAX_OPEN_PER_USER) open.remove(mine.remove(0));
            open.put(id, held);
        }
        return solveAutomatically(id, held, image);
    }

    public Step answer(Long userId, String id, String captcha) {
        Held held = owned(userId, id);
        if (held == null) return expired();
        if (captcha == null || captcha.isBlank()) throw new IllegalArgumentException("Type the CAPTCHA shown");
        Step step = submit(id, held, captcha.trim());
        return step != null ? step
                : new Step("CAPTCHA", id, image(id, held), "The CAPTCHA was wrong, type the new one", List.of());
    }

    public Step refresh(Long userId, String id) {
        Held held = owned(userId, id);
        if (held == null) return expired();
        try {
            return new Step("CAPTCHA", id, image(id, held), "", List.of());
        } catch (IllegalArgumentException e) {
            return expired();
        }
    }

    @Scheduled(fixedDelay = 300_000L, initialDelay = 300_000L)
    void purge() {
        Instant limit = Instant.now().minus(SESSION_LIFE);
        synchronized (open) {
            open.values().removeIf(h -> h.created().isBefore(limit));
        }
    }

    private Step solveAutomatically(String id, Held held, byte[] image) {
        byte[] current = image;
        for (int attempt = 1; solver.available() && attempt <= solver.maxAttempts(); attempt++) {
            Optional<String> text = solver.solve(current);
            if (text.isPresent()) {
                Step step = submit(id, held, text.get());
                if (step != null) return step;
            } else if (!solver.available()) {
                break;
            }
            current = fresh(id, held);
        }
        return new Step("CAPTCHA", id, dataUrl(current), "", List.of());
    }

    private Step submit(String id, Held held, String captcha) {
        Map<String, String> form = new LinkedHashMap<>(held.form());
        form.put(held.captchaField(), captcha);
        String body;
        try {
            body = portal.call(held.session(), held.route(), form);
        } catch (IOException | RuntimeException e) {
            log.warn("eCourts search {} failed: {}", held.route(), e.getMessage());
            throw new IllegalArgumentException("Could not read the answer from eCourts, try again in a moment");
        }

        List<String> texts = portal.texts(body).stream()
                .filter(v -> !v.isBlank() && !v.matches("[A-Fa-f0-9]{16,}"))
                .filter(v -> !v.contains("captcha_image") && !v.toLowerCase().contains("<audio"))
                .toList();

        List<Section> sections = texts.stream()
                .filter(v -> v.toLowerCase().contains("<table"))
                .flatMap(v -> CaseSearchResultParser.parse(v).stream())
                .toList();
        if (!sections.isEmpty()) {
            forget(id);
            return new Step("DONE", id, null, "", sections);
        }

        String message = Jsoup.parse(String.join(" ", texts)).text().trim();
        String lower = message.toLowerCase();
        if (lower.contains("captcha") || (message.isBlank() && body.contains("captcha_image"))) return null;

        forget(id);
        if (sessionGone(lower)) return expired();
        if (lower.contains("not found") || lower.contains("no record")) {
            return new Step("DONE", id, null, "No case matches this search", List.of());
        }
        log.warn("eCourts search {} gave no result table: {}", held.route(),
                body.length() > 400 ? body.substring(0, 400) : body);
        throw new IllegalArgumentException(message.isBlank() || message.length() > 200
                ? "eCourts did not return a result, try again"
                : "eCourts: " + message);
    }

    static boolean sessionGone(String message) {
        return message.contains("invalid request")
                || (message.contains("session") && (message.contains("expired") || message.contains("timeout")
                || message.contains("timed out")));
    }

    private PortalSession session(String state) throws IOException {
        for (int attempt = 1; attempt <= 5; attempt++) {
            PortalSession session = portal.open(PAGE);
            if (portal.warmUp(session, state)) return session;
        }
        throw new IOException("the portal only gave unusable sessions");
    }

    private void select(PortalSession session, String state, String district, String complex,
                        String establishment) throws IOException {
        Map<String, String> form = new LinkedHashMap<>();
        form.put("complex_code", complex);
        form.put("selected_state_code", state);
        form.put("selected_dist_code", district);
        form.put("selected_est_code", establishment);
        portal.call(session, "casestatus/set_data", form);
    }

    private static Map<String, String> location(String state, String district, String complex, String establishment) {
        Map<String, String> form = new LinkedHashMap<>();
        form.put("state_code", state);
        form.put("dist_code", district);
        form.put("court_complex_code", code(complex));
        form.put("est_code", establishment);
        return form;
    }

    private static void advocate(Map<String, String> fields, Map<String, String> form) {
        String mode = match(fields, "mode", "[123]", "Choose how to search the advocate");
        form.put("radAdvt", mode);
        if (mode.equals("1")) {
            form.put("advocate_name", minLength(fields, "name", "Enter at least 3 characters of the advocate name"));
        } else {
            form.put("adv_bar_state", match(fields, "barState", "[A-Za-z]{1,6}", "Enter the bar state code"));
            form.put("adv_bar_code", match(fields, "barCode", "\\d{1,8}", "Enter the bar registration number"));
            form.put("adv_bar_year", year(fields, "barYear", true));
        }
        if (mode.equals("3")) {
            try {
                form.put("caselist_date", LocalDate.parse(fields.getOrDefault("date", "")).format(PORTAL_DATE));
            } catch (DateTimeParseException e) {
                throw new IllegalArgumentException("Select the case list date");
            }
        } else {
            form.put("case_status", status(fields, true));
        }
    }

    private static String captchaField(String type) {
        return switch (type) {
            case "party" -> "fcaptcha_code";
            case "caseNumber" -> "case_captcha_code";
            case "filingNumber" -> "file_captcha_code";
            case "advocate" -> "adv_captcha_code";
            case "fir" -> "fir_captcha_code";
            case "act" -> "act_captcha_code";
            case "caseType" -> "ct_captcha_code";
            default -> throw new IllegalArgumentException("Unknown search type");
        };
    }

    private static String code(String complex) {
        return complex.split("@")[0];
    }

    private static void require(String value, String pattern, String message) {
        if (value == null || !value.matches(pattern)) throw new IllegalArgumentException(message);
    }

    private static String match(Map<String, String> fields, String name, String pattern, String message) {
        String value = Optional.ofNullable(fields.get(name)).orElse("").trim();
        require(value, pattern, message);
        return value;
    }

    private static String minLength(Map<String, String> fields, String name, String message) {
        return match(fields, name, ".{3,99}", message);
    }

    private static String year(Map<String, String> fields, String name, boolean required) {
        return match(fields, name, required ? "(19|20)\\d{2}" : "((19|20)\\d{2})?", "Enter the year as YYYY");
    }

    private static String status(Map<String, String> fields, boolean both) {
        return match(fields, "status", both ? "Pending|Disposed|Both" : "Pending|Disposed", "Choose the case status");
    }

    private Held owned(Long userId, String id) {
        synchronized (open) {
            Held held = open.get(id);
            if (held == null || !held.userId().equals(userId)) return null;
            if (held.created().isBefore(Instant.now().minus(SESSION_LIFE))) {
                open.remove(id);
                return null;
            }
            open.put(id, new Held(held.userId(), held.session(), held.route(), held.form(), held.captchaField(),
                    Instant.now()));
            return held;
        }
    }

    private void forget(String id) {
        synchronized (open) {
            open.remove(id);
        }
    }

    private byte[] fresh(String id, Held held) {
        try {
            return portal.captcha(held.session());
        } catch (IOException | RuntimeException e) {
            forget(id);
            throw new IllegalArgumentException("Could not get a new CAPTCHA from eCourts, try again in a moment");
        }
    }

    private String image(String id, Held held) {
        return dataUrl(fresh(id, held));
    }

    private static String dataUrl(byte[] image) {
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(image);
    }

    private static Step expired() {
        return new Step("EXPIRED", null, null, "This session expired, search again", List.of());
    }
}
