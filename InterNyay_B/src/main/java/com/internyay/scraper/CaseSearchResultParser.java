package com.internyay.scraper;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class CaseSearchResultParser {

    private static final Pattern CNR = Pattern.compile("['\"]([A-Z]{4}[A-Z0-9]{12})['\"]");

    public record Row(List<String> cells, String cnr) {}

    public record Section(String title, List<String> headers, List<Row> rows) {}

    private CaseSearchResultParser() {
    }

    public static List<Section> parse(String html) {
        List<Section> sections = new ArrayList<>();
        String clean = html.replaceAll("(?i)</?br\\s*/?>", " ");

        for (Element table : Jsoup.parseBodyFragment(clean).select("table")) {
            List<String> headers = new ArrayList<>();
            List<Row> rows = new ArrayList<>();
            String title = "";

            for (Element line : table.select("tr")) {
                if (line.closest("table") != table) continue;
                List<Element> cells = line.children().stream().filter(c -> c.is("td, th")).toList();
                if (cells.isEmpty()) continue;

                if (cells.stream().allMatch(c -> c.is("th"))) {
                    if (cells.size() == 1) {
                        add(sections, title, headers, rows);
                        rows = new ArrayList<>();
                        title = cells.get(0).text().trim();
                    } else {
                        headers = new ArrayList<>(cells.stream().map(c -> c.text().trim()).toList());
                    }
                    continue;
                }

                String cnr = null;
                List<String> values = new ArrayList<>();
                for (Element cell : cells) {
                    Element link = cell.selectFirst("[onclick*=viewHistory]");
                    if (link == null) {
                        values.add(cell.text().trim());
                        continue;
                    }
                    Matcher found = CNR.matcher(link.attr("onclick"));
                    if (found.find()) cnr = found.group(1);
                    link.remove();
                    String rest = cell.text().trim();
                    if (!rest.isEmpty()) values.add(rest);
                }
                if (values.stream().anyMatch(v -> !v.isEmpty())) rows.add(new Row(values, cnr));
            }
            add(sections, title, headers, rows);
        }
        return sections;
    }

    private static void add(List<Section> sections, String title, List<String> headers, List<Row> rows) {
        if (rows.isEmpty()) return;
        int width = rows.stream().mapToInt(r -> r.cells().size()).max().orElse(0);
        List<String> shown = new ArrayList<>(headers.subList(0, Math.min(width, headers.size())));
        while (shown.size() < width) shown.add("");
        List<Row> padded = rows.stream().map(r -> {
            List<String> cells = new ArrayList<>(r.cells());
            while (cells.size() < width) cells.add("");
            return new Row(cells, r.cnr());
        }).toList();
        sections.add(new Section(title, shown, padded));
    }
}
