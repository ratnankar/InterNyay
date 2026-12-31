package com.internyay.util;

public final class ProfileImages {

    private static final int MAX_LENGTH = 2_000_000;

    private ProfileImages() {
    }

    public static String check(String picture) {
        if (picture == null || picture.isBlank()) {
            return picture;
        }
        if (!picture.startsWith("data:image/") || picture.length() > MAX_LENGTH) {
            throw new IllegalArgumentException("Photo must be an image smaller than 2MB");
        }
        return picture;
    }
}
