package com.internyay.scheduler;

import com.internyay.entity.CauseListRunLog.Origin;
import com.internyay.service.CauseListAutoRunService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.concurrent.CompletableFuture;

@Component
@RequiredArgsConstructor
@Slf4j
public class CauseListScheduler {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final CauseListAutoRunService autoRun;
    private final SchedulerRegistry registry;

    @Value("${causelist.auto.cron:0 0 17-23 * * *}")
    private String cron;

    @Value("${ecourts.api.startup-catchup:true}")
    private boolean startupCatchUp;

    @PostConstruct
    void register() {
        registry.register("causelist_evening", "Cause list numbers",
                "Looks up the cause list numbers of the chosen hearing date(s) for cases that still have none.", cron,
                "TOMORROW", this::run);
    }

    public void run(List<LocalDate> dates) {
        String label = clock(ZonedDateTime.now(IST)) + " run";
        for (LocalDate date : dates) {
            autoRun.runForDate(date, dates.size() > 1 ? label + " (" + date + ")" : label);
        }
    }

    @EventListener(ApplicationReadyEvent.class)
    public void catchUpOnStartup() {
        if (!startupCatchUp || !autoRun.enabled()) return;

        CompletableFuture.runAsync(() -> {
            try {
                autoRun.runBlocking(LocalDate.now(IST), Origin.AUTO, "Startup catch-up (today)");
                autoRun.runBlocking(LocalDate.now(IST).plusDays(1), Origin.AUTO, "Startup catch-up (tomorrow)");
            } catch (RuntimeException e) {
                log.error("Cause-list startup catch-up failed", e);
            }
        });
    }

    private static String clock(ZonedDateTime time) {
        int hour = time.getHour();
        int twelve = hour % 12 == 0 ? 12 : hour % 12;
        return twelve + (hour < 12 ? " AM" : " PM");
    }
}
