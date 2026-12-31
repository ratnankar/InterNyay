package com.internyay.util;

import java.util.Base64;

public final class Texts {

    private Texts() {
    }

    public static boolean isBlank(String text) {
        return text == null || text.isBlank();
    }

    public static String blankToNull(String text) {
        return isBlank(text) ? null : text.trim();
    }

    public static String emptyToNull(String text) {
        return isBlank(text) ? null : text;
    }

    public static String trimToEmpty(String text) {
        return text == null ? "" : text.trim();
    }

    public static String pngDataUrl(byte[] image) {
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(image);
    }
}
