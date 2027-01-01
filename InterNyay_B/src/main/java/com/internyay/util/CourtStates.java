package com.internyay.util;

import java.util.List;

public final class CourtStates {

    public static final String DELHI = "Delhi";
    public static final String HARYANA = "Haryana";
    public static final String UTTAR_PRADESH = "Uttar Pradesh";

    public static final List<String> ALL = List.of(DELHI, HARYANA, UTTAR_PRADESH);

    private CourtStates() {}

    public static String canonical(String value) {
        if (value == null || value.isBlank()) return DELHI;

        String wanted = value.trim();
        return ALL.stream()
                .filter(s -> s.equalsIgnoreCase(wanted))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("State must be one of " + String.join(", ", ALL)));
    }

    public static String courtTitle(String court) {
        String name = court == null ? "" : court.trim();
        String lower = name.toLowerCase(java.util.Locale.ROOT);
        return name.isEmpty() || lower.contains("court") || lower.contains("tribunal") ? name : name + " Court";
    }
}
