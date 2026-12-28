package com.internyay.service;

import com.internyay.entity.Case;
import com.internyay.repository.CaseRepository;
import com.internyay.util.CaseStatuses;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

@Slf4j
@Service
public class DisposalNatureBackfillService {

    private static final Duration RETRY_AFTER = Duration.ofHours(24);
    private static final long PAUSE_MILLIS = 3_000L;

    private final CaseRepository caseRepo;
    private final ScrapingService scraping;
    private final TransactionTemplate tx;
    private final int batch;
    private final Map<Long, Instant> attempted = new ConcurrentHashMap<>();
    private final AtomicBoolean running = new AtomicBoolean();

    public DisposalNatureBackfillService(CaseRepository caseRepo, ScrapingService scraping, TransactionTemplate tx,
                                         @Value("${disposal.backfill.batch:25}") int batch) {
        this.caseRepo = caseRepo;
        this.scraping = scraping;
        this.tx = tx;
        this.batch = batch;
    }

    @Scheduled(fixedDelayString = "${disposal.backfill.delay-ms:3600000}",
            initialDelayString = "${disposal.backfill.initial-delay-ms:300000}")
    void schedule() {
        if (batch <= 0 || !scraping.available() || !running.compareAndSet(false, true)) return;
        Thread.startVirtualThread(() -> {
            try {
                backfill();
            } finally {
                running.set(false);
            }
        });
    }

    private void backfill() {
        Instant retryBefore = Instant.now().minus(RETRY_AFTER);
        attempted.values().removeIf(at -> at.isBefore(retryBefore));

        var due = caseRepo.findDecidedWithoutDisposalNature().stream()
                .filter(c -> !attempted.containsKey(c.getId()))
                .limit(batch)
                .toList();
        if (due.isEmpty()) return;

        int filled = 0;
        for (var item : due) {
            attempted.put(item.getId(), Instant.now());
            try {
                var outlook = scraping.lookUpOutlook(item.getCnrNo());
                if (outlook.isPresent() && save(item.getId(), outlook.get().history())) filled++;
                Thread.sleep(PAUSE_MILLIS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } catch (RuntimeException e) {
                log.warn("[disposal-backfill] case {}: {}", item.getId(), e.getMessage());
            }
        }
        log.info("[disposal-backfill] checked {} decided cases, updated {}", due.size(), filled);
    }

    private boolean save(Long caseId, EcourtsCaseService.Snapshot decision) {
        return Boolean.TRUE.equals(tx.execute(status -> {
            Case c = caseRepo.findById(caseId).orElse(null);
            if (c == null || !CaseStatuses.DECIDED.equalsIgnoreCase(c.getStatus())) return false;
            if (!NextHearingUpdateService.applyDecision(c, decision)) return false;
            caseRepo.save(c);
            return true;
        }));
    }
}
