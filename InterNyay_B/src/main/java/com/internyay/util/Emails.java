package com.internyay.util;

public final class Emails {

    private Emails() {
    }

    public static String normalize(String rawEmail) {
        return rawEmail == null ? "" : rawEmail.trim().toLowerCase();
    }
}
