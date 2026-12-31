package com.internyay.util;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

public final class CourtPreferences {

    private CourtPreferences() {}

    public static final int MAX = 30;

    public static List<Long> parse(String raw) {
        if (raw == null || raw.isBlank()) return new ArrayList<>();
        Set<Long> ids = new LinkedHashSet<>();
        for (String part : raw.split(",")) {
            try {
                ids.add(Long.parseLong(part.trim()));
            } catch (NumberFormatException ignored) {
            }
        }
        return new ArrayList<>(ids);
    }

    public static String join(List<Long> ids) {
        if (ids == null || ids.isEmpty()) return null;
        return String.join(",", ids.stream().map(String::valueOf).toList());
    }
}
