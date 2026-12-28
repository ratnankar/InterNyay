package com.internyay.service;

import com.internyay.scraper.CaptchaSolverClient;
import com.internyay.scraper.DistrictPortalClient;
import com.internyay.scraper.DistrictPortalClient.PortalSession;
import com.internyay.scraper.DistrictPortalClient.SubmitResult;
import com.internyay.scraper.PortalCaseParser;
import com.internyay.scraper.PortalCaseParser.OrderRow;
import com.internyay.scraper.PortalCaseParser.ParsedCase;
import com.internyay.util.DisposalOutcomes;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

// Reads the case page of the eCourts Services portal (case status by CNR) to find out whether an order exists
// for one hearing date. It uses the same portal client, CAPTCHA reader and page parser as the Add Case lookup
// (CnrLookupService), so nothing here talks to the paid eCourts API.
//
// There is nobody to type a CAPTCHA when this runs in the background, so it needs the automatic CAPTCHA reader
// (captcha.solver.*). Without it, or when the portal is down, the answer is simply "nothing found".
@Slf4j
@Service
public class ScrapingService {

    // Tries to get a usable portal session before giving up
    private static final int SESSION_TRIES = 3;

    private final DistrictPortalClient portal;
    private final CaptchaSolverClient solver;
    private final List<String> pages;
    private final String searchPath;
    private final String stateCode;
    private final String displayPdfPath;

    public ScrapingService(
            DistrictPortalClient portal,
            CaptchaSolverClient solver,
            @Value("${cnr.portal.page:home/index,casestatus/index,cnr_status/index}") String pages,
            @Value("${cnr.portal.path.search:cnr_status/searchByCNR/}") String searchPath,
            @Value("${causelist.district.state-code:26}") String stateCode,
            @Value("${cnr.portal.path.display-pdf:home/display_pdf}") String displayPdfPath) {
        this.portal = portal;
        this.solver = solver;
        this.pages = Arrays.stream(pages.split(",")).map(String::trim).filter(v -> !v.isEmpty()).toList();
        this.searchPath = searchPath;
        this.stateCode = stateCode;
        this.displayPdfPath = displayPdfPath;
    }

    // Whether the automatic CAPTCHA reader can be used right now (background lookups need it)
    public boolean available() {
        return solver.available();
    }

    // An order PDF downloaded from the portal, with the file name eCourts gives it (order-3.pdf)
    public record FetchedOrder(String fileName, byte[] pdf) {}

    // Downloads the order of the date from a case page that was read on a portal session
    private Optional<FetchedOrder> downloadOrder(String cnr, Read read, LocalDate hearingDate) throws IOException {
        OrderRow row = read.parsed().orders().stream()
                .filter(o -> hearingDate.equals(o.date()) && o.link() != null)
                .findFirst()
                .orElse(null);
        if (row == null) return Optional.empty();

        byte[] pdf = read.session() == null ? null : portal.orderPdf(read.session(), displayPdfPath, row.link());
        if (pdf == null) {
            // The portal sometimes answers an order request with a page instead of the file: ask once more
            try { Thread.sleep(1500); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); return Optional.empty(); }
            pdf = portal.orderPdf(read.session(), displayPdfPath, row.link());
        }
        if (pdf == null || pdf.length == 0) return Optional.empty();

        log.info("CNR {}: order {} for {} downloaded ({} bytes)", cnr, row.fileName(), hearingDate, pdf.length);
        return Optional.of(new FetchedOrder(row.fileName(), pdf));
    }

    // What the portal's case page says about where the case goes next
    //  nextHearing - the "Next Hearing Date" of the page, null when it shows none
    //  disposed    - the page says the case is disposed
    //  history     - every past hearing date and order file on the page (null when not read)
    //  filingDate  - the "Filing Date" of the page (null when it shows none)
    //  courtNo     - the court room of the "Court Number and Judge" line (null or empty when it shows none)
    public record CaseOutlook(boolean disposed, LocalDate nextHearing, EcourtsCaseService.Snapshot history,
                              LocalDate filingDate, String courtNo) {
        public CaseOutlook(boolean disposed, LocalDate nextHearing, EcourtsCaseService.Snapshot history) {
            this(disposed, nextHearing, history, null, null);
        }
        public CaseOutlook(boolean disposed, LocalDate nextHearing) { this(disposed, nextHearing, null, null, null); }
    }

    // The next hearing date eCourts shows for the case. Empty when it could not be read: no automatic CAPTCHA reader,
    // the portal is down, or the page was not this case (never throws), so the caller simply tries again later
    public Optional<CaseOutlook> lookUpOutlook(String rawCnr) {
        String cnr = EcourtsCaseService.normalizeCnr(rawCnr);
        if (cnr == null) return Optional.empty();

        if (!solver.available()) {
            log.info("CNR {}: next hearing date not looked up, the automatic CAPTCHA reader is not available", cnr);
            return Optional.empty();
        }

        try {
            Read read = readCaseWithSession(cnr);
            if (read == null) return Optional.empty();
            ParsedCase parsed = read.parsed();

            log.info("CNR {}: eCourts shows next hearing {}{}", cnr,
                    parsed.nextHearing() == null ? "none" : parsed.nextHearing(),
                    parsed.disposed() ? " (disposed)" : "");

            return Optional.of(outlookOf(read));
        } catch (IOException | RuntimeException e) {
            log.warn("CNR {}: eCourts next hearing date lookup failed: {}", cnr, e.getMessage());
            return Optional.empty();
        }
    }

    // The parsed case page together with the portal session it was read on (an order download needs that session)
    private record Read(PortalSession session, ParsedCase parsed) {}

    // A portal session that is ready for a CAPTCHA the user types (the automatic reader could not read it)
    public record Manual(PortalSession session, String cnr) {}

    // What a lookup gave: the case page (read), or a session waiting for a typed CAPTCHA (manual), or neither (it failed)
    private record Attempt(Read read, Manual manual) {}

    // The result of a lookup that can ask the user for the CAPTCHA: value when it was read, manual when the user has to type
    // the CAPTCHA, both null when the portal could not be read at all
    public record Outcome<T>(T value, Manual manual) {}

    private Read readCaseWithSession(String cnr) throws IOException {
        Attempt attempt = attemptCase(cnr, false);
        return attempt == null ? null : attempt.read();
    }

    // Opens a portal session, reads the CAPTCHA automatically and returns the parsed case page with its session. When the
    // CAPTCHA cannot be read (or there is no reader) and askUser is set, the session is handed back for the user to type it
    private Attempt attemptCase(String cnr, boolean askUser) throws IOException {
        PortalSession session = openUsableSession(cnr);

        for (int attempt = 1; solver.available() && attempt <= solver.maxAttempts(); attempt++) {
            byte[] image = portal.captcha(session);

            var text = solver.solve(image);
            if (text.isEmpty()) {
                if (!solver.available()) break;
                continue;
            }

            SubmitResult result = portal.searchCnr(session, searchPath, cnr, text.get());
            if (result.html() != null) {
                Read read = readOf(session, cnr, result);
                return read == null ? null : new Attempt(read, null);
            }
            if (!result.captchaRejected()) {
                log.info("CNR {}: portal has no case page ({})", cnr, result.message());
                return null;
            }
            // CAPTCHA refused: a new picture is fetched on the next round
        }

        if (askUser) {
            log.info("CNR {}: the CAPTCHA could not be read automatically, asking the user", cnr);
            return new Attempt(null, new Manual(session, cnr));
        }

        log.info("CNR {}: the CAPTCHA could not be read automatically, order not looked up", cnr);
        return null;
    }

    // The case page of a portal answer, or null when it is not this case
    private Read readOf(PortalSession session, String cnr, SubmitResult result) {
        ParsedCase parsed = PortalCaseParser.parse(result.html());
        if (!parsed.found() || !cnr.equalsIgnoreCase(parsed.cnr())) {
            log.warn("CNR {}: the portal's case page could not be read or was another case", cnr);
            return null;
        }
        return new Read(session, parsed);
    }

    // ---- the same lookups, asking the user for the CAPTCHA when the reader cannot read it ------------------------

    // Sends the CAPTCHA the user typed
    public SubmitResult submitManual(Manual manual, String captcha) throws IOException {
        return portal.searchCnr(manual.session(), searchPath, manual.cnr(), captcha);
    }

    // The next hearing outlook, or the session to ask the user's CAPTCHA on. value and manual are both null when it failed
    public Outcome<CaseOutlook> outlookOrManual(String rawCnr) {
        String cnr = EcourtsCaseService.normalizeCnr(rawCnr);
        if (cnr == null) return new Outcome<>(null, null);

        try {
            Attempt attempt = attemptCase(cnr, true);
            if (attempt == null) return new Outcome<>(null, null);
            if (attempt.manual() != null) return new Outcome<>(null, attempt.manual());
            return new Outcome<>(outlookOf(attempt.read()), null);
        } catch (IOException | RuntimeException e) {
            log.warn("CNR {}: eCourts next hearing date lookup failed: {}", cnr, e.getMessage());
            return new Outcome<>(null, null);
        }
    }

    // The outlook from the portal's answer to a CAPTCHA the user typed. Null when the page was not this case
    public CaseOutlook outlookFrom(Manual manual, SubmitResult result) {
        if (result.html() == null) return null;
        Read read = readOf(manual.session(), manual.cnr(), result);
        return read == null ? null : outlookOf(read);
    }

    private CaseOutlook outlookOf(Read read) {
        CaseOutlook outlook = outlookOf(read.parsed());
        EcourtsCaseService.Snapshot snap = outlook.history();
        if (snap == null || !snap.disposed() || !DisposalOutcomes.isGeneric(snap.disposalType())) return outlook;

        return outcomeFromOrders(read)
                .map(result -> new CaseOutlook(outlook.disposed(), outlook.nextHearing(),
                        new EcourtsCaseService.Snapshot(snap.caseStatus(), DisposalOutcomes.combine(snap.disposalType(), result),
                                snap.nextHearing(), snap.decisionDate(), snap.hearings(), snap.orderFiles()),
                        outlook.filingDate(), outlook.courtNo()))
                .orElse(outlook);
    }

    // The result as the orders of the decision date word it (the final order first, then the newest). The PDFs are only
    // read, never stored. A scanned order has no text, so it gives no answer
    private Optional<String> outcomeFromOrders(Read read) {
        if (read.session() == null) return Optional.empty();

        LocalDate decided = read.parsed().decisionDate();
        List<OrderRow> linked = read.parsed().orders().stream()
                .filter(o -> o.link() != null && o.date() != null)
                .toList();
        LocalDate day = decided != null ? decided
                : linked.stream().map(OrderRow::date).max(LocalDate::compareTo).orElse(null);

        List<OrderRow> candidates = linked.stream()
                .filter(o -> o.date().equals(day))
                .sorted(Comparator.comparing((OrderRow o) -> !"FINAL".equals(o.kind()))
                        .thenComparing(Comparator.comparingInt(OrderRow::number).reversed()))
                .limit(3)
                .toList();

        for (OrderRow row : candidates) {
            try {
                byte[] pdf = portal.orderPdf(read.session(), displayPdfPath, row.link());
                if (pdf == null || pdf.length == 0) continue;
                try (PDDocument document = Loader.loadPDF(pdf)) {
                    Optional<String> result = DisposalOutcomes.fromOrderText(new PDFTextStripper().getText(document));
                    if (result.isPresent()) return result;
                }
            } catch (IOException | RuntimeException e) {
                log.warn("Disposal result: order {} could not be read: {}", row.fileName(), e.getMessage());
            }
        }
        return Optional.empty();
    }

    private static CaseOutlook outlookOf(ParsedCase parsed) {
        return new CaseOutlook(parsed.disposed(), parsed.nextHearing(), EcourtsCaseService.snapshotOf(parsed),
                parsed.filingDate(), parsed.courtNo());
    }

    // The order of one hearing date, or the session to ask the user's CAPTCHA on. value and manual are both null when it failed
    public Outcome<FetchedOrder> orderOrManual(String rawCnr, LocalDate hearingDate) {
        String cnr = EcourtsCaseService.normalizeCnr(rawCnr);
        if (cnr == null || hearingDate == null) return new Outcome<>(null, null);

        try {
            Attempt attempt = attemptCase(cnr, true);
            if (attempt == null) return new Outcome<>(null, null);
            if (attempt.manual() != null) return new Outcome<>(null, attempt.manual());
            return new Outcome<>(downloadOrder(cnr, attempt.read(), hearingDate).orElse(null), null);
        } catch (IOException | RuntimeException e) {
            log.warn("CNR {}: eCourts order download for {} failed: {}", cnr, hearingDate, e.getMessage());
            return new Outcome<>(null, null);
        }
    }

    // The order from the portal's answer to a CAPTCHA the user typed. Empty when the date has no downloadable order
    public Optional<FetchedOrder> orderFrom(Manual manual, SubmitResult result, LocalDate hearingDate) {
        if (result.html() == null) return Optional.empty();
        Read read = readOf(manual.session(), manual.cnr(), result);
        if (read == null) return Optional.empty();

        try {
            return downloadOrder(manual.cnr(), read, hearingDate);
        } catch (IOException | RuntimeException e) {
            log.warn("CNR {}: eCourts order download for {} failed: {}", manual.cnr(), hearingDate, e.getMessage());
            return Optional.empty();
        }
    }

    // A session whose warm-up gives no districts is one the portal refuses every CAPTCHA on, so another is opened
    private PortalSession openUsableSession(String cnr) throws IOException {
        IOException last = null;
        for (int attempt = 1; attempt <= SESSION_TRIES; attempt++) {
            for (String page : pages) {
                try {
                    PortalSession session = portal.open(page);
                    if (portal.warmUp(session, stateCode)) return session;
                } catch (IOException e) {
                    last = e;
                }
            }
        }
        throw last != null ? last : new IOException("the portal only gave unusable sessions for CNR " + cnr);
    }
}