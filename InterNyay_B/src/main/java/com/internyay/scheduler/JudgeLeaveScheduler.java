package com.internyay.scheduler;

import com.internyay.service.DailyJudgeLeaveService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

import java.util.concurrent.CompletableFuture;

@Slf4j
@Component
@RequiredArgsConstructor
public class JudgeLeaveScheduler {

    private final DailyJudgeLeaveService service;
    private final SchedulerRegistry registry;

    @Value("${judgeleave.scrape.cron:0 0 * * * *}")
    private String cron;

    @PostConstruct
    void register() {
        registry.register("judge_leave_scrape", "Judges on Leave",
                "Reads the judges on leave from the district court websites.", cron, this::scrapeJudgesOnLeave);
    }

    public void scrapeJudgesOnLeave() {

        log.info("Starting scheduled Judges On Leave scraping...");

        service.scrapeAllDistricts();
    }

    @EventListener(ApplicationReadyEvent.class)
    public void scrapeOnStartup() {

        log.info("Application ready — refreshing Judges On Leave in the background...");

        CompletableFuture.runAsync(service::scrapeAllDistricts);
    }
}
