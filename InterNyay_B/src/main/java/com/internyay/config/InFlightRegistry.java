package com.internyay.config;

import org.springframework.stereotype.Component;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class InFlightRegistry {

    private final Map<String, Map<String, AtomicInteger>> running = new ConcurrentHashMap<>();

    public void start(String account, String action) {
        running.computeIfAbsent(account, k -> new ConcurrentHashMap<>())
                .computeIfAbsent(action, k -> new AtomicInteger())
                .incrementAndGet();
    }

    public void finish(String account, String action) {
        Map<String, AtomicInteger> mine = running.get(account);
        if (mine == null) return;
        mine.computeIfPresent(action, (k, n) -> n.decrementAndGet() <= 0 ? null : n);
        if (mine.isEmpty()) running.remove(account, mine);
    }

    public List<String> of(String account) {
        Map<String, AtomicInteger> mine = running.get(account);
        return mine == null ? List.of() : new ArrayList<>(mine.keySet());
    }

    public static String actionName(String method, String uri, String query) {
        String path = uri.startsWith("/api/") || uri.equals("/api") ? uri.substring(4) : uri;
        if (path.length() > 1 && path.endsWith("/")) path = path.substring(0, path.length() - 1);
        List<String> pairs = new ArrayList<>();
        if (query != null && !query.isBlank()) {
            for (String part : query.split("&")) {
                if (part.isEmpty()) continue;
                int eq = part.indexOf('=');
                String k = decode(eq < 0 ? part : part.substring(0, eq));
                String v = eq < 0 ? "" : decode(part.substring(eq + 1));
                if (!v.isEmpty()) pairs.add(k + "=" + v);
            }
            java.util.Collections.sort(pairs);
        }
        return method.toUpperCase() + " " + path + (pairs.isEmpty() ? "" : "?" + String.join("&", pairs));
    }

    private static String decode(String s) {
        try {
            return URLDecoder.decode(s, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return s;
        }
    }
}
