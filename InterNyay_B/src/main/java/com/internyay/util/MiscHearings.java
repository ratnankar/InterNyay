package com.internyay.util;

import com.internyay.entity.Hearing;

import java.util.regex.Pattern;

public final class MiscHearings {

    private static final Pattern LINE = Pattern.compile("^\\s*misc\\.?\\s*application\\s*:\\s*(.+?)\\s*$", Pattern.CASE_INSENSITIVE);

    private MiscHearings() {}

    public static boolean isMiscOnly(Hearing h) {
        if (h == null) return false;
        if (h.getOrderDocId() != null && !h.getOrderDocId().isBlank()) return false;
        if (h.getOutcome() != null && !h.getOutcome().isBlank()) return false;
        if (h.getNotes() == null || h.getNotes().isBlank()) return false;

        boolean sawApplication = false;
        for (String line : h.getNotes().split("\\R")) {
            if (line.isBlank()) continue;
            if (!LINE.matcher(line).matches()) return false;
            sawApplication = true;
        }
        return sawApplication;
    }
}
