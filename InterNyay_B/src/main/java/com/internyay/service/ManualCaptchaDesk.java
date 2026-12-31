package com.internyay.service;

import com.internyay.scraper.DistrictPortalClient;
import com.internyay.scraper.DistrictPortalClient.PortalSession;
import com.internyay.scraper.DistrictPortalClient.SubmitResult;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import static com.internyay.util.Texts.pngDataUrl;

@Slf4j
@Service
public class ManualCaptchaDesk {

    @FunctionalInterface
    public interface Submit {
        SubmitResult submit(String captcha) throws IOException;
    }

    @FunctionalInterface
    public interface Finish {
        Object finish(SubmitResult result);
    }

    @FunctionalInterface
    public interface Image {
        byte[] fetch() throws IOException;
    }

    public record Challenge(boolean needsCaptcha, String challengeId, String captchaImage, String message) {}

    private static final class Held {
        private final Long userId;
        private final Image image;
        private final Submit submit;
        private final Finish finish;
        private final Instant created = Instant.now();

        private Held(Long userId, Image image, Submit submit, Finish finish) {
            this.userId = userId;
            this.image = image;
            this.submit = submit;
            this.finish = finish;
        }
    }

    private final DistrictPortalClient portal;
    private final Duration ttl;
    private final Map<String, Held> open = new LinkedHashMap<>();

    public ManualCaptchaDesk(DistrictPortalClient portal,
                             @Value("${captcha.manual.ttl-minutes:10}") int ttlMinutes) {
        this.portal = portal;
        this.ttl = Duration.ofMinutes(Math.max(2, ttlMinutes));
    }

    public Challenge open(Long userId, PortalSession session, Submit submit, Finish finish, String message) {
        return open(userId, () -> portal.captcha(session), submit, finish, message);
    }

    public Challenge open(Long userId, Image image, Submit submit, Finish finish, String message) {
        byte[] picture;

        try {
            picture = image.fetch();
        } catch (IOException | RuntimeException e) {
            log.warn("Manual CAPTCHA: the picture could not be loaded: {}", e.getMessage());
            throw new IllegalArgumentException("Could not get the CAPTCHA from eCourts right now, try again in a moment");
        }

        String id = UUID.randomUUID().toString();
        synchronized (open) {
            open.put(id, new Held(userId, image, submit, finish));
        }
        return new Challenge(true, id, pngDataUrl(picture), message == null ? "" : message);
    }

    public Object answer(Long userId, String id, String captcha) {
        if (captcha == null || captcha.isBlank()) throw new IllegalArgumentException("Type the CAPTCHA shown");

        Held held = owned(userId, id);
        if (held == null) throw new IllegalArgumentException("This CAPTCHA has expired, press the button again");

        SubmitResult result;

        try {
            result = held.submit.submit(captcha.trim());
        } catch (IOException | RuntimeException e) {
            forget(id);
            log.warn("Manual CAPTCHA: submit failed: {}", e.getMessage());
            throw new IllegalArgumentException("Could not read the answer from eCourts right now, try again in a moment");
        }

        if (result.captchaRejected()) {
            return new Challenge(true, id, pngDataUrl(freshImage(id, held)), "The CAPTCHA was wrong, type the new one");
        }

        forget(id);
        return held.finish.finish(result);
    }

    public Challenge refresh(Long userId, String id) {
        Held held = owned(userId, id);
        if (held == null) throw new IllegalArgumentException("This CAPTCHA has expired, press the button again");
        return new Challenge(true, id, pngDataUrl(freshImage(id, held)), "");
    }

    public void cancel(Long userId, String id) {
        if (owned(userId, id) != null) forget(id);
    }

    private byte[] freshImage(String id, Held held) {
        try {
            return held.image.fetch();
        } catch (IOException | RuntimeException e) {
            forget(id);
            throw new IllegalArgumentException("Could not get a new CAPTCHA from eCourts, try again in a moment");
        }
    }

    private Held owned(Long userId, String id) {
        synchronized (open) {
            Held h = id == null ? null : open.get(id);
            if (h == null || !h.userId.equals(userId)) return null;
            if (h.created.isBefore(Instant.now().minus(ttl))) { open.remove(id); return null; }
            return h;
        }
    }

    private void forget(String id) {
        synchronized (open) {
            open.remove(id);
        }
    }

    @Scheduled(fixedDelay = 300_000L, initialDelay = 300_000L)
    void purge() {
        Instant limit = Instant.now().minus(ttl);
        synchronized (open) {
            open.values().removeIf(h -> h.created.isBefore(limit));
        }
    }
}
