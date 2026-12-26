package com.internyay.service;

import com.internyay.scraper.CaptchaSolverClient;
import com.internyay.scraper.DistrictCauseListParser;
import com.internyay.scraper.DistrictLeaveUrls;
import com.internyay.scraper.DistrictPortalClient.Option;
import com.internyay.scraper.DistrictPortalClient.SubmitResult;
import com.internyay.scraper.DistrictSiteClient;
import com.internyay.scraper.DistrictSiteClient.FirstPage;
import com.internyay.scraper.DistrictSiteClient.SiteSession;
import com.internyay.scraper.DistrictSiteUrls;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Base64;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Supplier;

// The eCourts Search page's cause list: the whole list of any court (judge) of any district court website on a date.
// Nothing is saved; the Admin cause list and the case refresh (DistrictCauseListRelayService) are not touched
@Slf4j
@Service
public class CauseListBrowseService {

    public record District(String district, String court) {}

    public record Choice(String value, String text) {}

    // status: CAPTCHA (type the image), DONE (sections is filled; empty with a message when no list) or EXPIRED
    public record Step(String status, String sessionId, String captchaImage, String message,
                       List<DistrictCauseListParser.Section> sections, boolean more) {}

    private record Rest(Long userId, Instant at, CompletableFuture<List<DistrictCauseListParser.Section>> sections) {}

    private static final class Pending {
        private final Long userId;
        private final SiteSession session;
        private final DistrictSiteClient.Selection selection;
        private final LocalDate date;
        private volatile String resultKey;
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

    // A visit of a district website opened before it is needed; loading its page is a large part of a search
    private record Spare(Instant at, SiteSession session) {}

    private record Found(Instant at, List<DistrictCauseListParser.Section> sections) {}

    private static final Duration SPARE_LIFE = Duration.ofMinutes(2);
    private static final Duration RESULT_LIFE = Duration.ofMinutes(10);
    private final Map<String, Deque<Spare>> spares = new ConcurrentHashMap<>();
    private final Set<String> preparing = ConcurrentHashMap.newKeySet();
    // Lists just read, so the same court and date asked again (by anyone) is answered at once
    private final Map<String, Found> results = new ConcurrentHashMap<>();

    private final Map<String, Rest> rests = new ConcurrentHashMap<>();

    private static final int MAX_OPEN_PER_USER = 3;
    private static final Duration SITE_IDLE = Duration.ofMinutes(3);
    private static final Duration LIST_TTL = Duration.ofHours(24);
    // A saved dropdown older than this is still served at once, and read again in the background
    private static final Duration LIST_FRESH = Duration.ofMinutes(30);
    private final Set<String> refreshing = ConcurrentHashMap.newKeySet();

    private final DistrictSiteClient site;
    private final CaptchaSolverClient solver;
    private final Duration ttl;
    private final int captchaLength;
    private final int autoAttempts;
    private static final long AUTO_BUDGET_MS = 6_000L;

    private final Map<String, Pending> open = new LinkedHashMap<>();
    // Court complex and court dropdowns, so changing a choice does not visit the district website every time
    private final Map<String, Cached> lists = new ConcurrentHashMap<>();

    public CauseListBrowseService(DistrictSiteClient site, CaptchaSolverClient solver,
                                  @Value("${causelist.district.session-ttl-minutes:10}") int ttlMinutes,
                                  @Value("${causelist.district-site.captcha-length:5}") int captchaLength,
                                  @Value("${causelist.district-site.auto-attempts:2}") int autoAttempts) {
        this.site = site;
        this.solver = solver;
        this.ttl = Duration.ofMinutes(Math.max(2, ttlMinutes));
        this.captchaLength = captchaLength;
        this.autoAttempts = Math.max(0, autoAttempts);
    }

    public List<District> districts() {
        return DistrictLeaveUrls.URLS.stream().map(d -> new District(d.district(), d.court())).toList();
    }

    public List<Choice> complexes(String district) {
        String base = baseUrl(district);
        return saved(base, () -> readComplexes(district, base));
    }

    public List<Choice> courts(String district, String complex) {
        String base = baseUrl(district);
        String key = base + "|" + complex;
        prepare(base);
        return saved(key, () -> readCourts(district, base, key, complex));
    }

    private List<Choice> readComplexes(String district, String base) {
        try {
            return remember(base, site.complexes(site.open(base)));
        } catch (IOException | RuntimeException e) {
            throw unreachable(district, e);
        }
    }

    private List<Choice> readCourts(String district, String base, String key, String complex) {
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

        String resultKey = String.join("|", base, complex, court, date.toString(), kind);
        Found known = results.get(resultKey);
        if (known != null && known.at().isAfter(Instant.now().minus(RESULT_LIFE)))
            return new Step("DONE", UUID.randomUUID().toString(), null, "", known.sections(), false);

        long began = System.currentTimeMillis();
        Pending held;
        byte[] first = null;
        try {
            SiteSession session = spare(base);
            if (session != null) {
                try {
                    first = site.captcha(session);
                } catch (IOException | RuntimeException e) {
                    session = null;
                }
            }
            if (session == null) session = site.open(base);
            Option chosenComplex = option(site.complexes(session), complex, "court complex");
            Option chosenCourt = court(session, base, chosenComplex, court);
            held = new Pending(userId, session,
                    new DistrictSiteClient.Selection(chosenComplex.value(), chosenCourt.value(), chosenCourt.text(), kind), date);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            throw unreachable(district, e);
        }

        held.resultKey = resultKey;
        prepare(base);
        long ready = System.currentTimeMillis();

        String id = UUID.randomUUID().toString();
        synchronized (open) {
            List<String> mine = open.entrySet().stream()
                    .filter(e -> e.getValue().userId.equals(userId)).map(Map.Entry::getKey).toList();
            for (int i = 0; i <= mine.size() - MAX_OPEN_PER_USER; i++) open.remove(mine.get(i));
            open.put(id, held);
        }

        synchronized (held) {
            byte[] image = first != null ? first : captcha(id, held);

            int tries = Math.min(autoAttempts, solver.maxAttempts());
            for (int attempt = 1; solver.available() && attempt <= tries
                    && System.currentTimeMillis() - ready < AUTO_BUDGET_MS; attempt++) {
                Optional<String> text = solver.solve(image, captchaLength);
                if (text.isPresent()) {
                    FirstPage page = submit(id, held, text.get());
                    if (!page.result().captchaRejected()) {
                        log.info("Cause list search for {}: connected in {} ms, list read in {} ms, {} CAPTCHA attempt(s)",
                                district, ready - began, System.currentTimeMillis() - ready, attempt);
                        return done(id, held, page);
                    }
                } else if (!solver.available()) {
                    break;
                }
                image = captcha(id, held);
            }
            log.info("Cause list search for {}: connected in {} ms, CAPTCHA handed to the user after {} ms",
                    district, ready - began, System.currentTimeMillis() - ready);
            return captchaStep(id, image, "");
        }
    }

    public Step answer(Long userId, String id, String text) {
        Pending held = live(userId, id);
        if (held == null) return expired();
        if (text == null || text.isBlank()) throw new IllegalArgumentException("Type the CAPTCHA shown");

        synchronized (held) {
            long began = System.currentTimeMillis();
            FirstPage page = submit(id, held, text);
            log.info("Cause list search: typed CAPTCHA answered in {} ms", System.currentTimeMillis() - began);
            if (page.result().captchaRejected())
                return captchaStep(id, captcha(id, held), "The CAPTCHA was wrong, type the new one");
            return done(id, held, page);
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

    public void warmUp(String district) {
        prepare(baseUrl(district));
    }

    public Step rest(Long userId, String id) {
        Rest rest = rests.get(id);
        if (rest == null || !rest.userId().equals(userId)) return expired();
        try {
            List<DistrictCauseListParser.Section> sections = rest.sections().get(50, TimeUnit.SECONDS);
            String message = sections.isEmpty() ? "The published list has no cases in it" : "";
            return new Step("DONE", id, null, message, sections, false);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalArgumentException("Could not read the rest of the list");
        } catch (ExecutionException e) {
            log.warn("Cause list search: the rest of a list could not be read: {}", e.getCause().getMessage());
            throw new IllegalArgumentException("Could not read the rest of the list");
        } catch (TimeoutException e) {
            throw new IllegalArgumentException("The court website is still sending the list");
        }
    }

    @Scheduled(fixedDelay = 300_000L, initialDelay = 300_000L)
    void purge() {
        Instant limit = Instant.now().minus(ttl);
        synchronized (open) {
            open.values().removeIf(p -> p.created.isBefore(limit));
        }
        rests.values().removeIf(r -> r.at().isBefore(Instant.now().minus(RESULT_LIFE)));
        lists.values().removeIf(c -> c.at().isBefore(Instant.now().minus(LIST_TTL)));
        results.values().removeIf(r -> r.at().isBefore(Instant.now().minus(RESULT_LIFE)));
        spares.values().forEach(q -> q.removeIf(x -> x.at().isBefore(Instant.now().minus(SPARE_LIFE))));
    }

    // Reads every court complex and judge dropdown ahead of time (a minute after start, then every 6 hours), so that
    // nobody has to wait for them. One request at a time with a pause, to be gentle with the court websites
    @Scheduled(fixedDelay = 21_600_000L, initialDelay = 60_000L)
    void warm() {
        CompletableFuture.runAsync(() -> {
            for (District d : districts()) {
                try {
                    String base = baseUrl(d.district());
                    for (Choice complex : readComplexes(d.district(), base)) {
                        Thread.sleep(2000);
                        readCourts(d.district(), base, base + "|" + complex.value(), complex.value());
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    return;
                } catch (RuntimeException e) {
                    log.info("Cause list search: judges of {} could not be read ahead: {}", d.district(), e.getMessage());
                }
            }
        });
    }

    private SiteSession spare(String base) {
        Deque<Spare> ready = spares.get(base);
        for (Spare s = ready == null ? null : ready.pollFirst(); s != null; s = ready.pollFirst()) {
            if (s.at().isAfter(Instant.now().minus(SPARE_LIFE))) return s.session();
        }
        return null;
    }

    // Keeps two visits ready (civil and criminal are searched together)
    private void prepare(String base) {
        if (!preparing.add(base)) return;
        CompletableFuture.runAsync(() -> {
            try {
                Deque<Spare> ready = spares.computeIfAbsent(base, b -> new ConcurrentLinkedDeque<>());
                ready.removeIf(x -> x.at().isBefore(Instant.now().minus(SPARE_LIFE)));
                while (ready.size() < 2) ready.add(new Spare(Instant.now(), site.open(base)));
            } catch (IOException | RuntimeException e) {
                log.debug("Cause list search: no visit could be prepared: {}", e.getMessage());
            } finally {
                preparing.remove(base);
            }
        });
    }

    private Step done(String id, Pending held, FirstPage page) {
        forget(id);
        SubmitResult result = page.result();
        if (result.html() == null) {
            String why = result.message() == null || result.message().isBlank()
                    ? "No cause list is published for this court on that date" : result.message();
            return new Step("DONE", id, null, why, List.of(), false);
        }
        List<DistrictCauseListParser.Section> sections = DistrictCauseListParser.sections(result.html());
        boolean more = !page.more().isEmpty();
        if (more) {
            rests.put(id, new Rest(held.userId, Instant.now(),
                    CompletableFuture.supplyAsync(() -> complete(held, page), Thread::startVirtualThread)));
        } else if (!sections.isEmpty()) {
            results.put(held.resultKey, new Found(Instant.now(), sections));
        }
        String message = sections.isEmpty() && !more ? "The published list has no cases in it" : "";
        return new Step("DONE", id, null, message, sections, more);
    }

    private List<DistrictCauseListParser.Section> complete(Pending held, FirstPage page) {
        long began = System.currentTimeMillis();
        try {
            List<DistrictCauseListParser.Section> sections = DistrictCauseListParser.sections(
                    page.result().html() + site.remaining(held.session, page.more()));
            if (!sections.isEmpty()) results.put(held.resultKey, new Found(Instant.now(), sections));
            log.info("Cause list search: remaining pages read in {} ms", System.currentTimeMillis() - began);
            return sections;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private Option court(SiteSession session, String base, Option complex, String court) throws IOException {
        Cached known = lists.get(base + "|" + complex.value());
        if (known != null) {
            for (Choice c : known.choices()) {
                if (c.value().equals(court)) return new Option(c.value(), c.text());
            }
        }
        return option(site.courts(session, complex), court, "court");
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

    private FirstPage submit(String id, Pending held, String captcha) {
        try {
            return site.firstPage(held.session, held.selection, held.date, captcha);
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

    private List<Choice> saved(String key, Supplier<List<Choice>> read) {
        Cached c = lists.get(key);
        if (c == null || c.at().isBefore(Instant.now().minus(LIST_TTL))) return read.get();

        if (c.at().isBefore(Instant.now().minus(LIST_FRESH)) && refreshing.add(key)) {
            CompletableFuture.runAsync(() -> {
                try {
                    read.get();
                } catch (RuntimeException e) {
                    log.debug("Cause list search: saved list kept, refresh failed: {}", e.getMessage());
                } finally {
                    refreshing.remove(key);
                }
            });
        }
        return c.choices();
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
        return new Step("CAPTCHA", id, "data:image/png;base64," + Base64.getEncoder().encodeToString(image), message, null, false);
    }

    private static Step expired() {
        return new Step("EXPIRED", null, null, "This session expired, start again", null, false);
    }
}
