package com.internyay.security;

import com.internyay.exception.TooManyAttemptsException;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

public class LoginAttemptLimiter {

    private record Entry(int failures, long windowStart, long lockedUntil) { }

    private final ConcurrentHashMap<String, Entry> entries = new ConcurrentHashMap<>();
    private final int maxFailures;
    private final long windowMs;
    private final long lockMs;

    public LoginAttemptLimiter(int maxFailures, Duration window, Duration lock) {
        this.maxFailures = maxFailures;
        this.windowMs = window.toMillis();
        this.lockMs = lock.toMillis();
    }

    public void check(String key) {
        Entry e = entries.get(key);
        if (e != null && e.lockedUntil() > System.currentTimeMillis()) {
            long minutes = Math.max(1, (e.lockedUntil() - System.currentTimeMillis() + 59_999) / 60_000);
            throw new TooManyAttemptsException(
                    "Too many failed sign-in attempts. Try again in " + minutes + " minute(s) or reset your password.");
        }
    }

    public void fail(String key) {
        long now = System.currentTimeMillis();
        entries.compute(key, (k, old) -> {
            if (old == null || now - old.windowStart() > windowMs) {
                return new Entry(1, now, 0);
            }
            int failures = old.failures() + 1;
            return failures >= maxFailures
                    ? new Entry(0, now, now + lockMs)
                    : new Entry(failures, old.windowStart(), 0);
        });
        if (entries.size() > 50_000) cleanup(now);
    }

    public void reset(String key) {
        entries.remove(key);
    }

    private void cleanup(long now) {
        entries.entrySet().removeIf(en -> en.getValue().lockedUntil() < now
                && now - en.getValue().windowStart() > windowMs);
    }
}
