package com.internyay.scheduler;

import com.internyay.service.NextHearingUpdateService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.concurrent.CompletableFuture;

@Component
@RequiredArgsConstructor
@Slf4j
public class NextHearingUpdateScheduler {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final NextHearingUpdateService update;
    private final SchedulerRegistry registry;

    @Value("${nexthearing.update.cron:0 0 17-23 * * *}")
    private String cron;

    @Value("${nexthearing.update.startup-catchup:true}")
    private boolean startupCatchUp;

    @PostConstruct
    void register() {
        registry.register("nexthearing_evening", "Next hearing dates",
                "Asks eCourts for the new next hearing date of cases still on the chosen date(s).", cron,
                "TODAY", this::run);
    }

    public void run(List<LocalDate> dates) {
        for (LocalDate date : dates) update.runBlocking(date);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void catchUpOnStartup() {
        if (!startupCatchUp || !update.enabled()) return;

        LocalTime now = java.time.ZonedDateTime.now(IST).toLocalTime();
        if (now.isBefore(LocalTime.of(17, 0))) return;

        CompletableFuture.runAsync(() -> {
            try {
                update.runForToday();
            } catch (RuntimeException e) {
                log.error("Next hearing date startup catch-up failed", e);
            }
        });
    }
}
