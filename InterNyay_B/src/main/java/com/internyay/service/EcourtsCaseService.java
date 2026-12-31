package com.internyay.service;

import com.internyay.scraper.PortalCaseParser.HistoryRow;
import com.internyay.util.CaseText;
import com.internyay.scraper.PortalCaseParser.OrderRow;
import com.internyay.scraper.PortalCaseParser.ParsedCase;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Pattern;

import static com.internyay.util.Texts.trimToEmpty;

@Service
public class EcourtsCaseService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final Pattern CNR_FORMAT = Pattern.compile("[A-Z0-9]{16}");

    public record Snapshot(
            String caseStatus,
            String disposalType,
            LocalDate nextHearing,
            LocalDate decisionDate,
            TreeMap<LocalDate, String> hearings,
            Map<LocalDate, String> orderFiles) {

        public boolean disposed() { return "DISPOSED".equalsIgnoreCase(caseStatus); }

        public boolean withdrawn() {
            return disposalType != null && disposalType.toUpperCase(Locale.ROOT).contains("WITHDRAWN");
        }
    }

    public record CaseDetail(
            String cnr,
            String caseNo,
            String filingDate,
            String status,
            String nextHearing,
            String caseNature,
            String caseType,
            String courtName,
            String state,
            String district,
            String courtNo,
            String judge,
            List<String> petitioners,
            List<String> respondents,
            List<String> petitionerAdvocates,
            List<String> respondentAdvocates,
            String firNo,
            String policeStation,
            int hearingCount,
            int orderCount,
            String caseStage,
            String actsSections,
            String registrationDate,
            String firstHearingDate,
            String efilingNo,
            String decisionDate,
            String disposalNature,
            String filingNo,
            String registrationNo,
            String firNumber,
            String firYear) {}

    public static CaseDetail detailOf(ParsedCase p) {

        Snapshot snap = snapshotOf(p);

        String status = "Pending";
        String nextHearing = snap.nextHearing() == null ? null : snap.nextHearing().toString();
        if (snap.disposed()) {
            status = snap.withdrawn() ? "Withdrawn" : "Decided";
            nextHearing = null;
        }

        String typeRaw = p.caseType() == null ? "" : p.caseType().trim();
        String typeShort = typeRaw.contains(" - ") ? typeRaw.substring(0, typeRaw.indexOf(" - ")).trim() : typeRaw;
        String regNo = p.registrationNumber() == null ? "" : p.registrationNumber().trim();
        String caseNo = !regNo.isEmpty()
                ? (typeShort.isEmpty() ? regNo : typeShort + " " + regNo)
                : (p.filingNumber() == null ? "" : p.filingNumber().trim());

        boolean hasFir = !p.firNo().isEmpty() || !p.policeStation().isEmpty();
        String firRaw = trimToEmpty(p.firNo());
        int firSlash = firRaw.lastIndexOf('/');
        String firNumber = firSlash >= 0 ? firRaw.substring(0, firSlash).trim() : firRaw;
        String firYear = firSlash >= 0 ? firRaw.substring(firSlash + 1).trim() : "";

        boolean disposed = p.decisionDate() != null || !trimToEmpty(p.natureOfDisposal()).isEmpty();

        return new CaseDetail(
                p.cnr(),
                caseNo,
                p.filingDate() == null ? null : p.filingDate().toString(),
                status,
                nextHearing,
                natureOf(typeRaw + " " + String.join(" ", p.acts()), hasFir),
                typeShort,
                p.establishment(),
                "",
                "",
                p.courtNo(),
                p.judge(),
                p.petitioners(),
                p.respondents(),
                p.petitionerAdvocates(),
                p.respondentAdvocates(),
                p.firNo(),
                p.policeStation(),
                snap.hearings().size(),
                snap.orderFiles().size(),
                disposed ? "" : CaseText.normalizeStage(trimToEmpty(p.stage())),
                CaseText.cleanActs(String.join("; ", p.acts())),
                iso(p.registrationDate()),
                iso(p.firstHearing()),
                trimToEmpty(p.efilingNumber()),
                iso(p.decisionDate()),
                trimToEmpty(p.natureOfDisposal()),
                trimToEmpty(p.filingNumber()),
                regNo,
                firNumber,
                firYear);
    }

    private static String iso(LocalDate d) { return d == null ? "" : d.toString(); }

    public static Snapshot snapshotOf(ParsedCase p) {

        LocalDate today = LocalDate.now(IST);

        TreeMap<LocalDate, String> hearings = new TreeMap<>();
        for (HistoryRow row : p.history()) {
            LocalDate d = row.businessOn();
            if (d != null && !d.isAfter(today)) {
                hearings.merge(d, row.judge() == null ? "" : row.judge().trim(), (a, b) -> a.isBlank() ? b : a);
            }
        }

        Map<LocalDate, String> orderFiles = new TreeMap<>();
        for (OrderRow o : p.orders()) {
            if (o.date() != null) orderFiles.putIfAbsent(o.date(), o.fileName());
        }
        orderFiles.keySet().stream().filter(d -> !d.isAfter(today)).forEach(d -> hearings.putIfAbsent(d, ""));

        return new Snapshot(
                p.disposed() ? "DISPOSED" : "PENDING",
                p.natureOfDisposal(),
                p.nextHearing(),
                p.decisionDate(),
                hearings,
                orderFiles);
    }

    private static final Pattern CRIMINAL_WORDS = Pattern.compile(
            "criminal|\\bcrl\\b|\\bcr\\.?\\s?p\\.?\\s?c\\b|\\bbnss?\\b|suraksha sanhita|nyaya sanhita|\\bbns\\b|\\bipc\\b|\\bbail\\b|challan|sessions|police|\\bfir\\b"
          + "|\\bni act\\b|negotiable instruments?|\\bcheque\\b");
    private static final Pattern CIVIL_WORDS = Pattern.compile(
            "civil|\\bcs\\b|matrimon|family|divorce|custody|injunction|consumer|commercial|recovery|"
          + "partition|\\btenan|\\brent\\b|eviction|probate|succession|arbitration|\\bexecution|motor accident|\\bmacp?\\b");

    static String natureOf(String caseTypeText, boolean hasFir) {
        String hay = String.valueOf(caseTypeText).toLowerCase(Locale.ROOT);

        boolean criminal = CRIMINAL_WORDS.matcher(hay).find();
        boolean civil = CIVIL_WORDS.matcher(hay).find();
        if (criminal && !civil) return "Criminal";
        if (civil && !criminal) return "Civil";

        if (hasFir) return "Criminal";

        return criminal ? "Criminal" : "";
    }

    public static String normalizeCnr(String raw) {
        if (raw == null) return null;
        String cnr = raw.trim().toUpperCase(Locale.ROOT).replaceAll("[\\s-]", "");
        return CNR_FORMAT.matcher(cnr).matches() ? cnr : null;
    }
}
