package com.internyay.scraper;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

public final class DistrictCauseListParser {

    private static final Pattern SERIAL = Pattern.compile("^\\d{1,4}$");

    private DistrictCauseListParser() {
    }

    // One row of a list as the court published it; cnr is empty when the row carries none
    public record Row(List<String> cells, String cnr) {}

    // One table of a list (e.g. "Misc. cases") with its column headings
    public record Section(String title, List<String> headers, List<Row> rows) {}

    private static final Pattern CNR = Pattern.compile("^[A-Z0-9]{16}$");

    // The whole list, table by table. The later pages of a long table come as tables of the same heading and are joined
    public static List<Section> sections(String html) {
        Map<String, Section> out = new LinkedHashMap<>();
        Document document = Jsoup.parse(html == null ? "" : html);
        String previousKey = null;

        for (Element table : document.select("table")) {
            Element caption = table.selectFirst("caption");
            String title = caption == null ? "" : caption.text().trim();
            List<String> headers = new ArrayList<>(table.select("thead th").eachText());
            List<Row> rows = new ArrayList<>();

            for (Element tr : table.select("tbody tr, > tr")) {
                Elements cells = tr.select("> td");
                if (cells.size() < 2 || tr.selectFirst(".loadMoreCasesHolder") != null) continue;

                if (headers.isEmpty()) {
                    for (Element cell : cells) headers.add(cell.attr("data-th").trim());
                }

                List<String> texts = new ArrayList<>();
                for (Element cell : cells) texts.add(cell.text().trim());

                Element link = tr.selectFirst("[data-cno]");
                String cnr = link == null ? "" : link.attr("data-cno").trim().toUpperCase(java.util.Locale.ROOT);
                rows.add(new Row(texts, CNR.matcher(cnr).matches() ? cnr : ""));
            }

            if (rows.isEmpty()) continue;

            // A later page may come without its caption: it continues the table before it
            String key = title.isEmpty() && previousKey != null ? previousKey : title;
            previousKey = key;
            Section section = out.computeIfAbsent(key, k -> new Section(k, headers, new ArrayList<>()));
            section.rows().addAll(rows);
        }
        return new ArrayList<>(out.values());
    }

    public static Map<CaseKey, Integer> serialNumbers(String html) {
        Map<CaseKey, Integer> serials = new HashMap<>();
        Document document = Jsoup.parse(html == null ? "" : html);

        for (Element row : document.select("tr")) {
            Elements cells = row.select("td");

            if (cells.size() < 2) {
                continue;
            }

            String first = cells.get(0).text().trim();

            if (!SERIAL.matcher(first).matches()) {
                continue;
            }

            int serial = Integer.parseInt(first);

            for (int i = 1; i < cells.size(); i++) {
                for (CaseKey key : CaseKey.findAll(cells.get(i).text())) {
                    serials.putIfAbsent(key, serial);
                }
            }
        }
        return serials;
    }
}
