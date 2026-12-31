package com.internyay.scraper;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;

public final class DistrictSiteUrls {

    private static final String LEAVE_PAGE = "judges-on-leave/";

    private static final Map<String, String> ALIASES = Map.of("rouseavenue", "newdelhi");

    private DistrictSiteUrls() {
    }

    public static Optional<String> baseUrlFor(String district) {
        String wanted = squash(district);
        wanted = ALIASES.getOrDefault(wanted, wanted);

        for (DistrictLeaveUrls.DistrictInfo info : DistrictLeaveUrls.URLS) {
            if (squash(info.district()).equals(wanted)) {
                String url = info.url();
                return Optional.of(url.endsWith(LEAVE_PAGE) ? url.substring(0, url.length() - LEAVE_PAGE.length()) : url);
            }
        }
        return Optional.empty();
    }

    private static String squash(String text) {
        return text == null ? "" : text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }
}
