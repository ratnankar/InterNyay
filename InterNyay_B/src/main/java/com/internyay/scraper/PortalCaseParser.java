package com.internyay.scraper;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;
import org.jsoup.nodes.Node;
import org.jsoup.nodes.TextNode;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Reads the case page of the eCourts Services portal ("Case Details", "Case Status", parties, acts, "Case History",
// "Interim Orders"...) into a ParsedCase.
//
// The page is first turned into lines of text, one table row or block per line and a tab between cells, which is
// what copying the page gives. The sections are then read from that text, so a change in the portal's markup
// (class names, nesting) does not matter as long as the labels stay. Only the links of the orders are read from the HTML.
public final class PortalCaseParser {

    private PortalCaseParser() {}

    public record HistoryRow(String judge, LocalDate businessOn, LocalDate hearingDate, String purpose) {}

    // number: the order number the portal prints; link: the argument of the row's displayPdf('...') call, or null
    public record OrderRow(String kind, int number, LocalDate date, String link) {
        public String fileName() { return ("FINAL".equals(kind) ? "judgment-" : "order-") + number + ".pdf"; }
    }

    public record ParsedCase(
            String establishment,
            String caseType,
            String filingNumber,
            LocalDate filingDate,
            String registrationNumber,
            LocalDate registrationDate,
            String efilingNumber,
            String cnr,
            LocalDate firstHearing,
            LocalDate nextHearing,
            String stage,
            String courtNo,
            String judge,
            List<String> petitioners,
            List<String> petitionerAdvocates,
            List<String> respondents,
            List<String> respondentAdvocates,
            List<String> acts,
            String firNo,
            String policeStation,
            LocalDate decisionDate,
            String natureOfDisposal,
            boolean disposed,
            List<HistoryRow> history,
            List<OrderRow> orders) {

        // True when the page really was a case page
        public boolean found() { return cnr != null && !cnr.isEmpty() && (caseType != null && !caseType.isEmpty()); }
    }

    private static final Pattern DATE = Pattern.compile("\\b(\\d{2})-(\\d{2})-(\\d{4})\\b");
    private static final Pattern LONG_DATE = Pattern.compile("(\\d{1,2})(?:st|nd|rd|th)?\\s+([A-Za-z]+)\\s+(\\d{4})");
    private static final Pattern CNR = Pattern.compile("\\b[A-Z]{4}\\d{12}\\b");
    private static final Pattern DISPLAY_PDF = Pattern.compile("displayPdf\\(((?:'[^']*'|\"[^\"]*\"|[^)'\"])*)\\)");
    private static final Pattern QUOTED = Pattern.compile("'([^']*)'|\"([^\"]*)\"");
    // The portal's displayPdf(normal_v, case_val, court_code, filename, appFlag) fields, in call order
    private static final String[] PDF_FIELDS = {"normal_v", "case_val", "court_code", "filename", "appFlag"};
    private static final DateTimeFormatter LONG = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH);

    // Headings that start a new section of the page
    private static final Pattern SECTION = Pattern.compile(
            "^(Case Details|Case Status|Petitioner and Advocate|Respondent and Advocate|Acts|FIR Details|Case History|"
          + "Interim Orders|Final Orders(?: and Judgements?)?|Orders?|Process Details|Case Transfer Details|"
          + "Subordinate Court Information|Objections|Link Cases|IA Details|Processes|IA Status|Main Matters|Documents?)\\s*$", Pattern.CASE_INSENSITIVE);

    // A cell that is only a field name ("e-Filing Date"), which a field with no value picks up as its value
    private static final Pattern LABEL_ONLY = Pattern.compile(
            "^(?:e-?filing (?:number|date)|filing (?:number|date)|registration (?:number|date)|cnr number|case type|"
          + "first hearing date|next hearing date|case stage|court number and judge|decision date|nature of disposal)\\s*:?$",
            Pattern.CASE_INSENSITIVE);

    public static ParsedCase parse(String html) {
        org.jsoup.nodes.Document doc = Jsoup.parse(html == null ? "" : html);
        List<String> lines = lines(doc.body());
        return fromLines(lines, orderLinks(doc));
    }

    // Same, from text lines already made (used by the tests with a copy of the page)
    public static ParsedCase fromLines(List<String> lines, List<OrderRow> linked) {

        String text = String.join("\n", lines);

        // The court is the line above "Case Details"
        String establishment = "";
        for (int i = 0; i < lines.size(); i++) {
            if (lines.get(i).trim().equalsIgnoreCase("Case Details")) {
                for (int k = i - 1; k >= 0; k--) {
                    if (!lines.get(k).isBlank()) { establishment = lines.get(k).trim(); break; }
                }
                break;
            }
        }
        if (establishment.equalsIgnoreCase("Back")) establishment = "";

        String caseType = value(text, "Case Type");
        String filingNumber = value(text, "Filing Number");
        if (caseType.isEmpty()) caseType = typeOfFilingNumber(filingNumber);
        LocalDate filingDate = shortDate(value(text, "Filing Date"));
        String registrationNumber = value(text, "Registration Number");
        LocalDate registrationDate = shortDate(value(text, "Registration Date"));

        String efilingNumber = value(text, "e-Filing Number");

        Matcher cnrMatcher = CNR.matcher(value(text, "CNR Number").toUpperCase(Locale.ROOT));
        String cnr = cnrMatcher.find() ? cnrMatcher.group() : "";
        if (cnr.isEmpty()) {
            Matcher any = CNR.matcher(text.toUpperCase(Locale.ROOT));
            if (any.find()) cnr = any.group();
        }

        LocalDate firstHearing = longDate(value(text, "First Hearing Date"));
        LocalDate nextHearing = longDate(value(text, "Next Hearing Date"));
        String stage = value(text, "Case Stage");

        // "785-Judicial Magistrate First Class (NI Act)-08": the court room number, then the judge. Family courts write the room
        // with a letter prefix ("FC-3-Judge Family Court"), which is part of the court room number
        String courtNoJudge = value(text, "Court Number and Judge");
        String courtNo = "";
        String judge = courtNoJudge;
        Matcher room = Pattern.compile("^\\s*((?:[A-Za-z]{1,3}\\s*-\\s*)?\\d+[A-Za-z]?)\\s*-\\s*(.+)$").matcher(courtNoJudge);
        if (room.find()) { courtNo = room.group(1); judge = room.group(2).trim(); }

        // Decision: only a decided case shows these
        LocalDate decisionDate = longDate(value(text, "Decision Date"));
        if (decisionDate == null) decisionDate = shortDate(value(text, "Decision Date"));
        String disposal = value(text, "Nature of Disposal");
        boolean disposed = !disposal.isEmpty() || decisionDate != null
                || Pattern.compile("case\\s+disposed", Pattern.CASE_INSENSITIVE).matcher(text).find();

        List<String> petitioners = new ArrayList<>();
        List<String> petitionerAdvocates = new ArrayList<>();
        parties(section(lines, "Petitioner and Advocate"), petitioners, petitionerAdvocates);

        List<String> respondents = new ArrayList<>();
        List<String> respondentAdvocates = new ArrayList<>();
        parties(section(lines, "Respondent and Advocate"), respondents, respondentAdvocates);

        if (petitioners.isEmpty()) petitioners.addAll(labelledNames(lines, "Petitioner"));
        if (respondents.isEmpty()) respondents.addAll(labelledNames(lines, "Respondent"));

        // Acts: "Negotiable Instruments Act <tab> 138" under the header row
        List<String> acts = new ArrayList<>();
        for (String row : section(lines, "Acts")) {
            String[] cells = cells(row);
            if (cells.length == 0 || cells[0].toLowerCase(Locale.ROOT).startsWith("under act")) continue;
            // A row that is not an act: a process id, an IA row or a CNR number (any state, DLST..., HRGR...) from a table that follows the acts
            if (cells[0].matches("(?i)^(?:P?[A-Z]{4}\\d{8,}.*|process.*|ia .*|main .*)$")) continue;
            String section = cells.length > 1 ? cells[1].replaceAll("[,;\\s]+$", "") : "";
            acts.add(section.isEmpty() ? cells[0] : cells[0] + " - Section " + section);
        }

        String[] fir = firDetails(lines, text);
        String firNo = fir[0];
        String policeStation = fir[1];

        // Case history: judge, business on date, hearing date, purpose
        List<HistoryRow> history = new ArrayList<>();
        for (String row : section(lines, "Case History")) {
            String[] cells = cells(row);
            if (cells.length < 3) continue;
            LocalDate business = shortDate(cells[1]);
            if (business == null) continue;
            history.add(new HistoryRow(cells[0], business, shortDate(cells[2]), cells.length > 3 ? cells[3] : ""));
        }

        // Orders: the links come from the HTML; the rows of the text fill in orders that have no link
        List<OrderRow> orders = new ArrayList<>(linked);
        if (orders.isEmpty()) {
            orders.addAll(orderRows(section(lines, "Interim Orders"), "INTERIM"));
            orders.addAll(orderRows(sectionMatching(lines, "^Final Orders.*"), "FINAL"));
        }

        return new ParsedCase(establishment, caseType, filingNumber, filingDate, registrationNumber, registrationDate,
                efilingNumber, cnr, firstHearing, nextHearing, stage, courtNo, judge,
                petitioners, petitionerAdvocates, respondents, respondentAdvocates, acts,
                firNo, policeStation, decisionDate, disposal, disposed, history, orders);
    }

    // ---- HTML to lines ------------------------------------------------------------------------------------------

    private static final List<String> BLOCKS = List.of(
            "div", "p", "tr", "table", "li", "ul", "ol", "section", "h1", "h2", "h3", "h4", "h5", "h6", "br", "center", "form", "thead", "tbody");

    static List<String> lines(Element root) {
        StringBuilder sb = new StringBuilder();
        walk(root, sb);
        List<String> out = new ArrayList<>();
        for (String raw : sb.toString().split("\n")) {
            String line = raw.replace(' ', ' ').replaceAll("[ \\r\\f]+", " ").replaceAll(" ?\t ?", "\t").strip();
            line = line.replaceAll("^\t+|\t+$", "").replaceAll("\t{2,}", "\t");
            if (!line.isEmpty()) out.add(line);
        }
        return out;
    }

    private static void walk(Node node, StringBuilder sb) {
        if (node instanceof TextNode t) {
            sb.append(t.text());
            return;
        }
        if (!(node instanceof Element e)) return;
        String tag = e.tagName();
        if (tag.equals("script") || tag.equals("style")) return;

        boolean block = BLOCKS.contains(tag);
        boolean cell = tag.equals("td") || tag.equals("th");
        if (block) sb.append('\n');
        if (cell) sb.append('\t');
        for (Node child : e.childNodes()) walk(child, sb);
        if (cell) sb.append('\t');
        if (block) sb.append('\n');
    }

    // ---- links of the orders ------------------------------------------------------------------------------------

    // Order rows that have a "copy of order" link, in page order
    private static List<OrderRow> orderLinks(org.jsoup.nodes.Document doc) {
        List<OrderRow> out = new ArrayList<>();
        for (Element table : doc.select("table")) {
            if (!table.text().toLowerCase(Locale.ROOT).contains("order number")) continue;

            // Judgments and final orders sit under their own heading
            String before = "";
            Element prev = table.previousElementSibling();
            for (int i = 0; i < 3 && prev != null; i++, prev = prev.previousElementSibling()) before += " " + prev.text();
            String kind = Pattern.compile("final|judg", Pattern.CASE_INSENSITIVE).matcher(before.length() > 160 ? before.substring(0, 160) : before).find()
                    && !before.toLowerCase(Locale.ROOT).contains("interim") ? "FINAL" : "INTERIM";

            for (Element row : table.select("tr")) {
                String rowText = row.text();
                Matcher number = Pattern.compile("^\\s*(\\d+)\\b").matcher(row.select("td").isEmpty() ? "" : row.select("td").first().text());
                Matcher date = DATE.matcher(rowText);
                if (!number.find() || !date.find()) continue;

                String link = null;
                for (Element a : row.select("a")) {
                    Matcher m = DISPLAY_PDF.matcher(a.attr("onclick") + " " + a.attr("href"));
                    if (m.find()) { link = pdfLink(m.group(1)); break; }
                }
                out.add(new OrderRow(kind, Integer.parseInt(number.group(1)), shortDate(date.group()), link));
            }
        }
        return out;
    }

    // The argument of an order link as the query string orderPdf() posts. Older pages call displayPdf('a=1&b=2') with the
    // query string itself; the current page calls displayPdf('normal_v', 'case_val', 'court_code', 'filename', 'appFlag')
    static String pdfLink(String arguments) {
        List<String> args = new ArrayList<>();
        Matcher q = QUOTED.matcher(arguments);
        while (q.find()) args.add(q.group(1) != null ? q.group(1) : q.group(2));
        if (args.isEmpty()) return null;
        if (args.size() == 1) return args.get(0);

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < args.size() && i < PDF_FIELDS.length; i++) {
            if (i > 0) sb.append('&');
            sb.append(PDF_FIELDS[i]).append('=').append(java.net.URLEncoder.encode(args.get(i), java.nio.charset.StandardCharsets.UTF_8));
        }
        return sb.toString();
    }

    // Order rows from text: "1 <tab> 01-08-2023 <tab> COPY OF ORDER"
    private static List<OrderRow> orderRows(List<String> rows, String kind) {
        List<OrderRow> out = new ArrayList<>();
        for (String row : rows) {
            String[] cells = cells(row);
            if (cells.length < 2 || !cells[0].matches("\\d+")) continue;
            LocalDate d = shortDate(cells[1]);
            if (d != null) out.add(new OrderRow(kind, Integer.parseInt(cells[0]), d, null));
        }
        return out;
    }

    // ---- text helpers -------------------------------------------------------------------------------------------

    private static String[] cells(String row) {
        List<String> out = new ArrayList<>();
        for (String c : row.split("\t")) {
            String t = c.strip();
            if (!t.isEmpty()) out.add(t);
        }
        return out.toArray(new String[0]);
    }

    private static final Pattern FIR_LABEL = Pattern.compile(
            "^(?:police station|fir (?:number|no\\.?)|year)\\s*:?$", Pattern.CASE_INSENSITIVE);

    private static String[] firDetails(List<String> lines, String fullText) {
        List<String> block = section(lines, "FIR Details");
        String[] found = firFromLabels(String.join("\n", block), true);
        if (found[0].isEmpty() && found[1].isEmpty()) found = firFromTable(block);
        if (found[0].isEmpty() && found[1].isEmpty()) found = firFromTable(lines);
        if (found[0].isEmpty() && found[1].isEmpty()) found = firFromLabels(fullText, false);
        return found;
    }

    private static String[] firFromLabels(String text, boolean withYear) {
        String number = firValue(text, "FIR Number", "FIR No.", "FIR No");
        String year = withYear ? firValue(text, "Year", "FIR Year") : "";
        String station = firValue(text, "Police Station");
        String firNo = number.isEmpty() ? "" : (year.isEmpty() || number.contains("/") ? number : number + "/" + year);
        return new String[] {firNo, station};
    }

    private static String firValue(String text, String... labels) {
        for (String label : labels) {
            Matcher m = Pattern.compile("(?:^|[\\t\\n])[ ]*" + Pattern.quote(label) + "(?:[ \\t]*:[ \\t]*|[ \\t]+)([^\\t\\n]*)",
                    Pattern.CASE_INSENSITIVE).matcher(text);
            while (m.find()) {
                String v = m.group(1).strip().replaceFirst("^:\\s*", "");
                if (!v.isEmpty() && !FIR_LABEL.matcher(v).matches()) return v;
            }
        }
        return "";
    }

    private static String[] firFromTable(List<String> rows) {
        for (int i = 0; i + 1 < rows.size(); i++) {
            String[] head = cells(rows.get(i));
            int station = cellIndex(head, "police station");
            int number = Math.max(cellIndex(head, "fir number"), cellIndex(head, "fir no"));
            int year = cellIndex(head, "year");
            if (station < 0 || number < 0) continue;
            for (int k = i + 1; k < rows.size() && k <= i + 3; k++) {
                String[] data = cells(rows.get(k));
                if (data.length == 0) continue;
                String no = number >= 0 && number < data.length ? data[number].replaceFirst("^:\\s*", "") : "";
                String yr = year >= 0 && year < data.length ? data[year].replaceFirst("^:\\s*", "") : "";
                String st = station >= 0 && station < data.length ? data[station].replaceFirst("^:\\s*", "") : "";
                if (FIR_LABEL.matcher(no).matches()) no = "";
                if (FIR_LABEL.matcher(st).matches()) st = "";
                String firNo = no.isEmpty() ? "" : (yr.isEmpty() || no.contains("/") ? no : no + "/" + yr);
                return new String[] {firNo, st};
            }
        }
        return new String[] {"", ""};
    }

    private static int cellIndex(String[] cells, String label) {
        for (int i = 0; i < cells.length; i++) {
            if (cells[i].replaceAll("[:.]", "").strip().equalsIgnoreCase(label)) return i;
        }
        return -1;
    }

    // The lines of a section: after its heading, up to the next heading
    private static List<String> section(List<String> lines, String heading) {
        return sectionMatching(lines, "^" + Pattern.quote(heading) + "$");
    }

    private static List<String> sectionMatching(List<String> lines, String headingRegex) {
        Pattern start = Pattern.compile(headingRegex, Pattern.CASE_INSENSITIVE);
        List<String> out = new ArrayList<>();
        boolean in = false;
        for (String line : lines) {
            String t = line.strip();
            if (!in) { if (start.matcher(t).matches()) in = true; continue; }
            if (SECTION.matcher(t).matches()) break;
            out.add(line);
        }
        return out;
    }

    // "Label <tab> value" or "Label: value" anywhere in the text; the value runs to the next tab or the line end
    private static String value(String text, String label) {
        Pattern p = Pattern.compile("(?:^|[\\t\\n])\\s*" + Pattern.quote(label) + "\\s*:?\\s*[\\t ]\\s*([^\\t\\n]*)", Pattern.CASE_INSENSITIVE);
        Matcher m = p.matcher(text);
        while (m.find()) {
            String v = m.group(1).strip().replaceFirst("^:\\s*", "");
            if (!v.isEmpty() && !LABEL_ONLY.matcher(v).matches()) return v;
        }
        return "";
    }

    private static String typeOfFilingNumber(String filingNumber) {
        int slash = filingNumber == null ? -1 : filingNumber.indexOf('/');
        return slash > 0 ? filingNumber.substring(0, slash).trim() : "";
    }

    private static List<String> labelledNames(List<String> lines, String label) {
        List<String> out = new ArrayList<>();
        for (String line : lines) {
            String[] c = cells(line);
            if (c.length == 2 && c[0].equalsIgnoreCase(label)) addUnique(out, c[1]);
        }
        return out;
    }

    // "1) NAME" lines are the parties, "Advocate- NAME" lines the advocates
    private static void parties(List<String> rows, List<String> names, List<String> advocates) {
        for (String row : rows) {
            String line = row.replace('\t', ' ').strip();
            Matcher adv = Pattern.compile("^Advocate\\s*[-:]\\s*(.+)$", Pattern.CASE_INSENSITIVE).matcher(line);
            if (adv.find()) { addUnique(advocates, adv.group(1)); continue; }
            Matcher party = Pattern.compile("^\\d+\\)\\s*(.+)$").matcher(line);
            if (party.find()) { addUnique(names, party.group(1)); continue; }
            // A name given without a number
            if (names.isEmpty() && !line.isEmpty()) addUnique(names, line);
        }
    }

    private static void addUnique(List<String> list, String value) {
        String v = value.strip();
        if (!v.isEmpty() && !list.contains(v)) list.add(v);
    }

    private static LocalDate shortDate(String text) {
        if (text == null) return null;
        Matcher m = DATE.matcher(text);
        if (!m.find()) return null;
        try {
            return LocalDate.of(Integer.parseInt(m.group(3)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(1)));
        } catch (java.time.DateTimeException e) {
            return null;
        }
    }

    // "07th December 2026"
    private static LocalDate longDate(String text) {
        if (text == null || text.isBlank()) return null;
        Matcher m = LONG_DATE.matcher(text);
        if (m.find()) {
            try {
                return LocalDate.parse(Integer.parseInt(m.group(1)) + " " + capitalise(m.group(2)) + " " + m.group(3), LONG);
            } catch (DateTimeParseException ignored) {
                // fall through to the numeric form
            }
        }
        return shortDate(text);
    }

    private static String capitalise(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1).toLowerCase(Locale.ROOT);
    }
}
