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

@Slf4j
@Service
public class ScrapingService {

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

    public boolean available() {
        return solver.available();
    }

    public record FetchedOrder(String fileName, byte[] pdf) {}

    private Optional<FetchedOrder> downloadOrder(String cnr, Read read, LocalDate hearingDate) throws IOException {
        OrderRow row = read.parsed().orders().stream()
                .filter(o -> hearingDate.equals(o.date()) && o.link() != null)
                .findFirst()
                .orElse(null);
        if (row == null) return Optional.empty();

        byte[] pdf = read.session() == null ? null : portal.orderPdf(read.session(), displayPdfPath, row.link());
        if (pdf == null) {
            try { Thread.sleep(1500); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); return Optional.empty(); }
            pdf = portal.orderPdf(read.session(), displayPdfPath, row.link());
        }
        if (pdf == null || pdf.length == 0) return Optional.empty();

        log.info("CNR {}: order {} for {} downloaded ({} bytes)", cnr, row.fileName(), hearingDate, pdf.length);
        return Optional.of(new FetchedOrder(row.fileName(), pdf));
    }

    public record CaseOutlook(boolean disposed, LocalDate nextHearing, EcourtsCaseService.Snapshot history,
                              LocalDate filingDate, String courtNo) {
        public CaseOutlook(boolean disposed, LocalDate nextHearing, EcourtsCaseService.Snapshot history) {
            this(disposed, nextHearing, history, null, null);
        }
        public CaseOutlook(boolean disposed, LocalDate nextHearing) { this(disposed, nextHearing, null, null, null); }
    }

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

    private record Read(PortalSession session, ParsedCase parsed) {}

    public record Manual(PortalSession session, String cnr) {}

    private record Attempt(Read read, Manual manual) {}

    public record Outcome<T>(T value, Manual manual) {}

    private Read readCaseWithSession(String cnr) throws IOException {
        Attempt attempt = attemptCase(cnr, false);
        return attempt == null ? null : attempt.read();
    }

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
        }

        if (askUser) {
            log.info("CNR {}: the CAPTCHA could not be read automatically, asking the user", cnr);
            return new Attempt(null, new Manual(session, cnr));
        }

        log.info("CNR {}: the CAPTCHA could not be read automatically, order not looked up", cnr);
        return null;
    }

    private Read readOf(PortalSession session, String cnr, SubmitResult result) {
        ParsedCase parsed = PortalCaseParser.parse(result.html());
        if (!parsed.found() || !cnr.equalsIgnoreCase(parsed.cnr())) {
            log.warn("CNR {}: the portal's case page could not be read or was another case", cnr);
            return null;
        }
        return new Read(session, parsed);
    }

    public SubmitResult submitManual(Manual manual, String captcha) throws IOException {
        return portal.searchCnr(manual.session(), searchPath, manual.cnr(), captcha);
    }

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
