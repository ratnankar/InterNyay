package com.internyay.scraper;

import com.internyay.scraper.DistrictPortalClient.PortalSession;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Component
public class CaseSearchRoutes {

    private static final Duration SCRIPT_LIFE = Duration.ofHours(1);
    private static final Pattern SUBMIT_ROUTE = Pattern.compile("(casestatus/(?!set_data|fill)[A-Za-z0-9_]+)");

    private final DistrictPortalClient portal;
    private String script = "";
    private Instant readAt = Instant.EPOCH;

    public CaseSearchRoutes(DistrictPortalClient portal) {
        this.portal = portal;
    }

    public String submit(PortalSession session, String function, String fallback) {
        String source = source(session);
        int start = source.indexOf("function " + function + "(");
        if (start < 0) return fallback;
        int end = source.indexOf("\nfunction ", start + 1);
        Matcher route = SUBMIT_ROUTE.matcher(source.substring(start, end < 0 ? source.length() : end));
        return route.find() ? route.group(1) : fallback;
    }

    public String fill(PortalSession session, String keyword, String fallback) {
        Matcher route = Pattern.compile("casestatus/fill[A-Za-z0-9_]*" + Pattern.quote(keyword) + "[A-Za-z0-9_]*",
                Pattern.CASE_INSENSITIVE).matcher(source(session));
        return route.find() ? route.group() : fallback;
    }

    private synchronized String source(PortalSession session) {
        if (!script.isEmpty() && readAt.plus(SCRIPT_LIFE).isAfter(Instant.now())) return script;
        try {
            script = portal.script(session, "searchByCaseStatus.js");
            readAt = Instant.now();
        } catch (IOException | RuntimeException e) {
            log.warn("eCourts case status script could not be read: {}", e.getMessage());
        }
        return script;
    }
}
