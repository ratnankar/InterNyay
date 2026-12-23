package com.internyay.service;

import com.internyay.scraper.CaptchaSolverClient;
import com.internyay.scraper.DistrictCauseListParser;
import com.internyay.scraper.DistrictLeaveUrls;
import com.internyay.scraper.DistrictPortalClient.Option;
import com.internyay.scraper.DistrictPortalClient.SubmitResult;
import com.internyay.scraper.DistrictSiteClient;
import com.internyay.scraper.DistrictSiteClient.SiteSession;
import com.internyay.scraper.DistrictSiteUrls;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

// The eCourts Search page's cause list: the whole list of any court (judge) of any district court website on a date.
// Nothing is saved; the Admin cause list and the case refresh (DistrictCauseListRelayService) are not touched
@Slf4j
@Service
public class CauseListBrowseService {

    public record District(String district, String court) {}

    public record Choice(String value, String text) {}

    // status: CAPTCHA (type the image), DONE (sections is filled; empty with a message when no list) or EXPIRED
    public record Step(String status, String sessionId, String captchaImage, String message,
                       List<DistrictCauseListParser.Section> sections) {}

    private static final class Pending {
        private final Long userId;
        private final SiteSession session;
        private final DistrictSiteClient.Selection selection;
        private final LocalDate date;
        private final Instant created = Instant.now();
        private volatile Instant used = Instant.now();

        private Pending(Long userId, SiteSession session, DistrictSiteClient.Selection selection, LocalDate date) {
            this.userId = userId;
            this.session = session;
            this.selection = selection;
            this.date = date;
        }
    }

    private record Cached(Instant at, List<Choice> choices) {}

    private static final int MAX_OPEN_PER_USER = 3;
    private static final Duration SITE_IDLE = Duration.ofMinutes(3);
    private static final Duration LIST_TTL = Duration.ofMinutes(15);

    private final DistrictSiteClient site;
    private final CaptchaSolverClient solver;
    private final Duration ttl;
    private final int captchaLength;

    private final Map<String, Pending> open = new LinkedHashMap<>();
    // Court complex and court dropdowns, so changing a choice does not visit the district website every time
    private final Map<String, Cached> lists = new ConcurrentHashMap<>();

    public CauseListBrowseService(DistrictSiteClient site, CaptchaSolverClient solver,
                                  @Value("${causelist.district.session-ttl-minutes:10}") int ttlMinutes,
                                  @Value("${causelist.district-site.captcha-length:5}") int captchaLength) {
        this.site = site;
        this.solver = solver;
        this.ttl = Duration.ofMinutes(Math.max(2, ttlMinutes));
        this.captchaLength = captchaLength;
    }

    public List<District> districts() {
        return DistrictLeaveUrls.URLS.stream().map(d -> new District(d.district(), d.court())).toList();
    }

    public List<Choice> complexes(String district) {
        String base = baseUrl(district);
        List<Choice> cached = cached(base);
        if (cached != null) return cached;

        try {
            return remember(base, site.complexes(site.open(base)));
        } catch (IOException | RuntimeException e) {
            throw unreachable(district, e);
        }
    }

    public List<Choice> courts(String district, String complex) {
        String base = baseUrl(district);
        String key = base + "|" + complex;
        List<Choice> cached = cached(key);
        if (cached != null) return cached;

        try {
            SiteSession session = site.open(base);
            return remember(key, site.courts(session, option(site.complexes(session), complex, "court complex")));
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            throw unreachable(district, e);
        }
    }

    public Step start(Long userId, String district, String complex, String court, LocalDate date, String kind) {
        if (!"civ".equals(kind) && !"cri".equals(kind))
            throw new IllegalArgumentException("Choose the civil or the criminal list");
        String base = baseUrl(district);

        Pending held;
        try {
            SiteSession session = site.open(base);
            Option chosenComplex = option(site.complexes(session), complex, "court complex");
            Option chosenCourt = option(site.courts(session, chosenComplex), court, "court");
            held = new Pending(userId, session,
                    new DistrictSiteClient.Selection(chosenComplex.value(), chosenCourt.value(), chosenCourt.text(), kind), date);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            throw unreachable(district, e);
        }

        String id = UUID.randomUUID().toString();
        synchronized (open) {
            List<String> mine = open.entrySet().stream()
                    .filter(e -> e.getValue().userId.equals(userId)).map(Map.Entry::getKey).toList();
            for (int i = 0; i <= mine.size() - MAX_OPEN_PER_USER; i++) open.remove(mine.get(i));
            open.put(id, held);
        }

        synchronized (held) {
            byte[] image = captcha(id, held);

            for (int attempt = 1; solver.available() && attempt <= solver.maxAttempts(); attempt++) {
                Optional<String> text = solver.solve(image, captchaLength);
                if (text.isPresent()) {
                    SubmitResult result = submit(id, held, text.get());
                    if (!result.captchaRejected()) return done(id, result);
                } else if (!solver.available()) {
                    break;
                }
                image = captcha(id, held);
            }
            return captchaStep(id, image, "");
        }
    }

    public Step answer(Long userId, String id, String text) {
        Pending held = live(userId, id);
        if (held == null) return expired();
        if (text == null || text.isBlank()) throw new IllegalArgumentException("Type the CAPTCHA shown");

        synchronized (held) {
            SubmitResult result = submit(id, held, text);
            if (result.captchaRejected())
                return captchaStep(id, captcha(id, held), "The CAPTCHA was wrong, type the new one");
            return done(id, result);
        }
    }

    public Step refresh(Long userId, String id) {
        Pending held = live(userId, id);
        if (held == null) return expired();

        synchronized (held) {
            try {
                return captchaStep(id, captcha(id, held), "");
            } catch (IllegalArgumentException e) {
                return expired();
            }
        }
    }

    @Scheduled(fixedDelay = 300_000L, initialDelay = 300_000L)
    void purge() {
        Instant limit = Instant.now().minus(ttl);
        synchronized (open) {
            open.values().removeIf(p -> p.created.isBefore(limit));
        }
        lists.values().removeIf(c -> c.at().isBefore(Instant.now().minus(LIST_TTL)));
    }

    private Step done(String id, SubmitResult result) {
        forget(id);
        if (result.html() == null) {
            String why = result.message() == null || result.message().isBlank()
                    ? "No cause list is published for this court on that date" : result.message();
            return new Step("DONE", id, null, why, List.of());
        }
        List<DistrictCauseListParser.Section> sections = DistrictCauseListParser.sections(result.html());
        return new Step("DONE", id, null, sections.isEmpty() ? "The published list has no cases in it" : "", sections);
    }

    private byte[] captcha(String id, Pending held) {
        try {
            return site.captcha(held.session);
        } catch (IOException | RuntimeException e) {
            forget(id);
            log.warn("Cause list search: CAPTCHA could not be loaded: {}", e.getMessage());
            throw new IllegalArgumentException("Could not get the CAPTCHA from the court website, try again in a moment");
        }
    }

    private SubmitResult submit(String id, Pending held, String captcha) {
        try {
            return site.submit(held.session, held.selection, held.date, captcha);
        } catch (IOException | RuntimeException e) {
            forget(id);
            log.warn("Cause list search for {} failed: {}", held.selection.courtText(), e.getMessage());
            throw new IllegalArgumentException("Could not read the cause list right now, try again in a moment");
        }
    }

    // Only the districts listed in DistrictLeaveUrls can be asked, so the server is never pointed at another address
    private static String baseUrl(String district) {
        return DistrictSiteUrls.baseUrlFor(district)
                .orElseThrow(() -> new IllegalArgumentException("Choose a district from the list"));
    }

    private static Option option(List<Option> options, String value, String what) {
        return options.stream().filter(o -> o.value().equals(value)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Choose the " + what + " again"));
    }

    private List<Choice> cached(String key) {
        Cached c = lists.get(key);
        return c != null && c.at().isAfter(Instant.now().minus(LIST_TTL)) ? c.choices() : null;
    }

    private List<Choice> remember(String key, List<Option> options) {
        List<Choice> choices = options.stream().map(o -> new Choice(o.value(), o.text())).toList();
        if (!choices.isEmpty()) lists.put(key, new Cached(Instant.now(), choices));
        return choices;
    }

    private static IllegalArgumentException unreachable(String district, Exception e) {
        log.warn("Cause list search: the website of {} could not be read: {}", district, e.getMessage());
        String what = String.valueOf(e.getMessage()).contains("HTTP 5")
                ? "The " + district + " court website is returning a server error, try again after some time"
                : "Could not reach the " + district + " court website right now, try again in a moment";
        return new IllegalArgumentException(what);
    }

    private Pending owned(Long userId, String id) {
        synchronized (open) {
            Pending p = id == null ? null : open.get(id);
            if (p == null || !p.userId.equals(userId)) return null;
            if (p.created.isBefore(Instant.now().minus(ttl))) { open.remove(id); return null; }
            return p;
        }
    }

    private Pending live(Long userId, String id) {
        Pending held = owned(userId, id);
        if (held == null) return null;
        if (held.used.isBefore(Instant.now().minus(SITE_IDLE))) {
            forget(id);
            return null;
        }
        held.used = Instant.now();
        return held;
    }

    private void forget(String id) {
        synchronized (open) {
            open.remove(id);
        }
    }

    private static Step captchaStep(String id, byte[] image, String message) {
        return new Step("CAPTCHA", id, "data:image/png;base64," + Base64.getEncoder().encodeToString(image), message, null);
    }

    private static Step expired() {
        return new Step("EXPIRED", null, null, "This session expired, start again", null);
    }
}
