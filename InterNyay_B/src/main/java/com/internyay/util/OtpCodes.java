package com.internyay.util;

import java.security.SecureRandom;

public final class OtpCodes {

    private static final int LENGTH = 6;

    private static final SecureRandom RANDOM = new SecureRandom();

    private OtpCodes() {
    }

    public static String generate() {
        StringBuilder code = new StringBuilder(LENGTH);
        for (int i = 0; i < LENGTH; i++) {
            code.append(RANDOM.nextInt(10));
        }
        return code.toString();
    }
}
