package com.internyay.util;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public final class CourtMatch {

    private static final Set<String> COURT_NO_NOISE = Set.of("court", "room", "no", "nos", "number");

    private static final Set<String> NAME_NOISE = Set.of(
            "sh", "shri", "smt", "smti", "ms", "mrs", "mr", "dr", "ld", "hon", "ble", "honble",
            "justice", "judge", "the", "dj", "adj", "asj", "cmm", "acmm", "mm", "cj", "jj");

    private static final Pattern DIGIT_RUN = Pattern.compile("\\d+");

    private static final Pattern TRAILING_NUMERAL =
            Pattern.compile(".*[\\s\\-(]+([ivx]{1,4})\\s*\\)?\\s*$");

    private CourtMatch() {}

    public static String courtNo(String value) {
        if (value == null) return null;

        String cleaned = Arrays.stream(value.toLowerCase(Locale.ROOT).split("[^a-z0-9]+"))
                .filter(s -> !s.isEmpty() && !COURT_NO_NOISE.contains(s))
                .collect(Collectors.joining());

        if (cleaned.isEmpty()) return null;
        if (cleaned.chars().allMatch(Character::isDigit)) {
            cleaned = cleaned.replaceFirst("^0+(?=\\d)", "");
        }
        return cleaned;
    }

    public static String courtNoNumber(String value) {
        if (value == null) return null;

        Matcher m = DIGIT_RUN.matcher(value);
        String only = null;

        while (m.find()) {
            if (only != null) return null;
            only = m.group();
        }

        return only == null ? null : only.replaceFirst("^0+(?=\\d)", "");
    }

    public static boolean sameCourtNo(String a, String b) {
        String x = courtNo(a);
        String y = courtNo(b);

        if (x == null || y == null) return false;
        if (x.equals(y)) return true;

        String numberA = courtNoNumber(a);
        return numberA != null && numberA.equals(courtNoNumber(b));
    }

    public static boolean sameJudge(String a, String b) {

        String numeralA = numeralSuffix(a);
        String numeralB = numeralSuffix(b);
        if (!java.util.Objects.equals(numeralA, numeralB)) return false;

        List<String> first = nameTokens(a, numeralA);
        List<String> second = nameTokens(b, numeralB);
        if (first.isEmpty() || second.isEmpty()) return false;

        List<String> small = first.size() <= second.size() ? first : second;
        List<String> large = small == first ? second : first;

        long fullWordsShared = small.stream().filter(t -> t.length() > 1 && large.contains(t)).count();
        if (small.size() == 1) {
            if (large.size() != 1 || small.get(0).length() < 2 || !small.get(0).equals(large.get(0))) return false;
        } else if (fullWordsShared < 2) {
            return false;
        }

        if (small.size() == large.size()) return pairsUp(small, large);

        return false;
    }

    private static boolean pairsUp(List<String> first, List<String> second) {
        List<String> left = new ArrayList<>(second);
        for (String t : first) {
            String hit = left.stream().filter(o -> tokenMatch(t, o)).findFirst().orElse(null);
            if (hit == null) return false;
            left.remove(hit);
        }
        return true;
    }

    public static boolean nameSearchMatches(String query, String name) {
        List<String> typed = nameTokens(query, null);
        if (typed.isEmpty() || name == null) return false;

        List<String> left = new ArrayList<>(nameTokens(name, numeralSuffix(name)));
        for (String t : typed) {
            String hit = left.stream().filter(w -> w.startsWith(t)).findFirst().orElse(null);
            if (hit == null) return false;
            left.remove(hit);
        }
        return true;
    }

    private static String numeralSuffix(String name) {
        if (name == null) return null;

        Matcher m = TRAILING_NUMERAL.matcher(name.trim().toLowerCase(Locale.ROOT));
        return m.matches() ? m.group(1) : null;
    }

    private static List<String> nameTokens(String name, String numeralSuffix) {
        if (name == null) return List.of();

        String plain = java.text.Normalizer.normalize(name, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");

        List<String> tokens = Arrays.stream(plain.toLowerCase(Locale.ROOT).split("[^a-z]+"))
                .filter(s -> !s.isEmpty() && !NAME_NOISE.contains(s))
                .collect(Collectors.toCollection(ArrayList::new));

        if (numeralSuffix != null && !tokens.isEmpty()
                && tokens.get(tokens.size() - 1).equals(numeralSuffix)) {
            tokens.remove(tokens.size() - 1);
        }
        return tokens;
    }

    private static boolean tokenMatch(String a, String b) {
        if (a.equals(b)) return true;
        if (a.length() == 1) return b.startsWith(a);
        if (b.length() == 1) return a.startsWith(b);
        return false;
    }
}
