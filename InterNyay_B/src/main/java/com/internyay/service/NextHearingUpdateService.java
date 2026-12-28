package com.internyay.service;

import com.internyay.util.DisposalOutcomes;
import com.internyay.entity.Case;
import com.internyay.entity.MiscApplication;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.MiscApplicationRepository;
import com.internyay.repository.CaseRepository.HearingDateDue;
import com.internyay.util.CaseStatuses;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

@Service
@Slf4j
public class NextHearingUpdateService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    public record Result(LocalDate date, int due, int updated, int stillPending, int unreadable, int disposed, int skipped) {
        public static Result none(LocalDate date) { return new Result(date, 0, 0, 0, 0, 0, 0); }

        public String summary() {
            if (due == 0) return "Nothing to update for " + date + ": every case has moved on or has no CNR number";
            return updated + " of " + due + " case(s) moved to a new hearing date"
                    + (stillPending > 0 ? ", " + stillPending + " not on eCourts yet" : "")
                    + (unreadable > 0 ? ", " + unreadable + " could not be read" : "")
                    + (disposed > 0 ? ", " + disposed + " disposed" : "")
                    + (skipped > 0 ? ", " + skipped + " left for the next run" : "");
        }

        public int toRetry() { return stillPending + unreadable + skipped; }
    }

    // What the manual "Refresh" button gets back
    // hearingsAdded / ordersFound: what the history sync brought in (past hearing dates the case was missing, and
    // order PDFs downloaded for hearings that had none)
    public record RefreshResult(Long caseId,
                                LocalDate nextHearing,
                                String status,
                                LocalDate decisionDate,
                                String message,
                                int hearingsAdded,
                                int ordersFound,
                                String disposalNature) {
        public RefreshResult(Long caseId, LocalDate nextHearing, String status, LocalDate decisionDate, String message) {
            this(caseId, nextHearing, status, decisionDate, message, 0, 0, null);
        }

        // The same answer, with the case's Nature of Disposal (Acquitted, Convicted...)
        RefreshResult withDisposalNature(String nature) {
            return new RefreshResult(caseId, nextHearing, status, decisionDate, message, hearingsAdded, ordersFound, nature);
        }

        // The same answer, with what the history sync did added to the message
        RefreshResult withHistory(int added, int orders) {
            if (added == 0 && orders == 0) return this;
            StringBuilder extra = new StringBuilder();
            if (added > 0) extra.append(added).append(" missing hearing date").append(added == 1 ? "" : "s").append(" added");
            if (orders > 0) {
                if (extra.length() > 0) extra.append(", ");
                extra.append(orders).append(" order").append(orders == 1 ? "" : "s").append(" downloaded from eCourts");
            }
            return new RefreshResult(caseId, nextHearing, status, decisionDate, message + ". " + extra, added, orders, disposalNature);
        }
    }

    private final CaseRepository caseRepo;
    private final ScrapingService scraping;
    private final HearingService hearingService;
    private final TransactionTemplate tx;   // atomic read-modify-write for the tiny status/date updates

    private final boolean enabled;
    private final long delayMs;
    private final long maxRunNanos;

    private final AtomicBoolean running = new AtomicBoolean(false);

    // Window for the CAPTCHA when the automatic reader cannot read it (null in unit tests: they get the old message)
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private ManualCaptchaDesk captchaDesk;

    // Misc. applications read from eCourts by their own CNR (null in unit tests that do not need them)
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private MiscApplicationRepository miscRepo;

    private final Map<LocalDate, Set<Long>> disposedToday = new ConcurrentHashMap<>();

    public NextHearingUpdateService(
            CaseRepository caseRepo,
            ScrapingService scraping,
            HearingService hearingService,
            TransactionTemplate tx,
            @Value("${nexthearing.update.enabled:true}") boolean enabled,
            @Value("${nexthearing.update.delay-ms:1500}") long delayMs,
            @Value("${nexthearing.update.max-minutes:50}") int maxMinutes) {
        this.caseRepo = caseRepo;
        this.scraping = scraping;
        this.hearingService = hearingService;
        this.tx = tx;
        this.enabled = enabled;
        this.delayMs = Math.max(0, delayMs);
        this.maxRunNanos = Math.max(5, Math.min(maxMinutes, 55)) * 60L * 1_000_000_000L;
    }

    public boolean enabled() {
        return enabled;
    }

    public Result runForToday() {
        return runBlocking(LocalDate.now(IST));
    }

    public Result runBlocking(LocalDate date) {
        if (!enabled) return Result.none(date);

        if (!running.compareAndSet(false, true)) {
            log.warn("[next-hearing] run for {} skipped: another run is still going", date);
            return Result.none(date);
        }

        try {
            return execute(date);
        } catch (RuntimeException e) {
            log.error("[next-hearing] run for {} failed", date, e);
            return Result.none(date);
        } finally {
            running.set(false);
        }
    }

    private Result execute(LocalDate date) {
        disposedToday.keySet().removeIf(d -> d.isBefore(date));
        Set<Long> settled = disposedToday.computeIfAbsent(date, d -> ConcurrentHashMap.newKeySet());

        List<HearingDateDue> due = caseRepo.findOpenWithCnrListedOn(date).stream()
                .filter(c -> !settled.contains(c.getId()))
                .toList();

        if (due.isEmpty()) {
            log.info("[next-hearing] {}: nothing to update", date);
            return Result.none(date);
        }

        if (!scraping.available()) {
            log.info("[next-hearing] {}: {} case(s) due, the automatic CAPTCHA reader is not available, left for the next run",
                    date, due.size());
            return new Result(date, due.size(), 0, 0, due.size(), 0, 0);
        }

        long deadline = System.nanoTime() + maxRunNanos;
        int updated = 0, pending = 0, unreadable = 0, disposed = 0, skipped = 0;
        Set<Long> handled = new HashSet<>();

        log.info("[next-hearing] {}: {} case(s) still on this date", date, due.size());

        for (HearingDateDue c : due) {
            if (System.nanoTime() > deadline) {
                skipped = due.size() - handled.size();
                log.warn("[next-hearing] {}: out of time, {} case(s) left for the next run", date, skipped);
                break;
            }
            handled.add(c.getId());

            Optional<ScrapingService.CaseOutlook> outlook = scraping.lookUpOutlook(c.getCnrNo());

            if (outlook.isEmpty()) {
                unreadable++;

            // disposed is checked first on purpose
            // A disposed case has no next hearing to move to, even if the portal still shows a
            // stale date. So it is marked Decided and the run forgets about it for the day.
            } else if (outlook.get().disposed()) {
                settled.add(c.getId());
                disposed++;
                markDecidedInTx(c.getId(), date, outlook.get().history());

            } else if (outlook.get().nextHearing() != null && outlook.get().nextHearing().isAfter(date)) {
                boolean moved;
                try {
                    moved = hearingService.applyEcourtsNextHearing(c.getId(), date, outlook.get().nextHearing());
                } catch (RuntimeException e) {
                    log.warn("[next-hearing] case {}: could not move to {}: {}", c.getId(), outlook.get().nextHearing(), e.getMessage());
                    unreadable++;
                    pause();
                    continue;
                }
                fillMiscDetails(c.getId(), outlook.get());
                if (moved) {
                    updated++;
                    // Notes which dates have an order on eCourts (nothing is downloaded: "Get order" does that)
                    try {
                        hearingService.syncEcourtsHistory(c.getId(), outlook.get().history(), c.getUserId());
                    } catch (RuntimeException e) {
                        log.warn("[next-hearing] case {}: order dates could not be noted: {}", c.getId(), e.getMessage());
                    }
                }

            } else {
                pending++;
            }

            pause();
        }

        Result result = new Result(date, due.size(), updated, pending, unreadable, disposed, skipped);
        log.info("[next-hearing] {}: {}", date, result.summary());
        return result;
    }

    // single-case refresh used by the manual "Refresh" button: the automatic CAPTCHA reader only, always a RefreshResult
    public RefreshResult refreshSingleCase(Long caseId, Long userId) {
        Case c = ownedCase(caseId, userId);

        if (c.getCnrNo() == null || c.getCnrNo().isBlank()) return noCnr(c);

        if (!scraping.available()) {
            return new RefreshResult(caseId, c.getNextHearing(), c.getStatus(), c.getDecisionDate(),
                    "The automatic CAPTCHA reader is not available right now, please try again later");
        }

        Optional<ScrapingService.CaseOutlook> outlookOpt = scraping.lookUpOutlook(c.getCnrNo());
        return outlookOpt.isEmpty() ? couldNotRead(c) : applyOutlook(caseId, userId, outlookOpt.get());
    }

    // The same refresh for the app's button: answers with a RefreshResult, or with a ManualCaptchaDesk.Challenge when the
    // CAPTCHA could not be read automatically and has to be typed (the typed CAPTCHA finishes this same refresh)
    public Object refreshOrAskCaptcha(Long caseId, Long userId) {
        if (captchaDesk == null) return refreshSingleCase(caseId, userId);

        Case c = ownedCase(caseId, userId);

        if (c.getCnrNo() == null || c.getCnrNo().isBlank()) return noCnr(c);

        // Order PDFs are never downloaded here: the dates that have an order on eCourts are only noted, and the
        // advocate gets each order with its "Get order" button
        ScrapingService.Outcome<ScrapingService.CaseOutlook> outcome = scraping.outlookOrManual(c.getCnrNo());

        if (outcome.value() != null) return applyOutlook(caseId, userId, outcome.value());
        if (outcome.manual() == null) return couldNotRead(c);

        ScrapingService.Manual manual = outcome.manual();
        return captchaDesk.open(userId, manual.session(),
                captcha -> scraping.submitManual(manual, captcha),
                result -> {
                    ScrapingService.CaseOutlook outlook = scraping.outlookFrom(manual, result);
                    Case fresh = caseRepo.findById(caseId).orElse(c);
                    return outlook == null ? couldNotRead(fresh) : applyOutlook(caseId, userId, outlook);
                },
                "");
    }

    private Case ownedCase(Long caseId, Long userId) {
        Case c = caseRepo.findById(caseId).orElse(null);
        if (c == null || c.getUser() == null || !c.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Case not found");
        }
        return c;
    }

    private RefreshResult noCnr(Case c) {
        return new RefreshResult(c.getId(), c.getNextHearing(), c.getStatus(), c.getDecisionDate(),
                "The case has no CNR number, so eCourts cannot be checked");
    }

    private RefreshResult couldNotRead(Case c) {
        return new RefreshResult(c.getId(), c.getNextHearing(), c.getStatus(), c.getDecisionDate(),
                "Could not read the case page on eCourts, please try again later");
    }

    // Fills in what the case is missing from the eCourts page, then the next hearing date part of the Refresh button
    private RefreshResult applyOutlook(Long caseId, Long userId, ScrapingService.CaseOutlook outlook) {
        Case c = caseRepo.findById(caseId).orElseThrow(() -> new IllegalArgumentException("Case not found"));
        LocalDate today = LocalDate.now(IST);

        // fill in what the case is missing: every past hearing date eCourts lists, and the order of each
        // Done first and on its own, so a failure here never blocks the next hearing date logic below
        int added = 0, orders = 0;
        try {
            var synced = hearingService.syncEcourtsHistory(caseId, outlook.history(), userId);
            if (synced != null) added = synced.created();
        } catch (RuntimeException e) {
            log.warn("[refresh] case {}: hearing history could not be synced: {}", caseId, e.getMessage());
        }

        // The filing date and court room of a misc. application read by its CNR (also an independent step)
        fillMiscDetails(caseId, outlook);

        RefreshResult result = decideNextHearing(c, outlook, today).withHistory(added, orders);
        return result.withDisposalNature(caseRepo.findById(caseId).orElse(c).getDisposalNature());
    }

    // A misc. application that has its own CNR is a case of its own that the advocate did not type in full: the filing date
    // and the court room come from the eCourts page. The court room is what the cause list lookup needs to find the
    // application, so without it no cause list number is ever read. Only what is still empty is filled in, and the filing
    // date of the application itself is replaced only while it is empty or just the day the application was added here
    // (the form's default), so a date the advocate changed is kept. Never throws: it must not block the hearing date logic
    private void fillMiscDetails(Long caseId, ScrapingService.CaseOutlook outlook) {
        if (outlook == null || (outlook.filingDate() == null && isBlank(outlook.courtNo()))) return;

        try {
            tx.executeWithoutResult(status -> {
                Case c = caseRepo.findById(caseId).orElse(null);
                if (c == null || !c.isMiscPortal()) return;

                boolean changed = false;
                LocalDate filing = outlook.filingDate();

                if (filing != null && c.getFilingDate() == null) {
                    c.setFilingDate(filing);
                    changed = true;
                }

                if (isBlank(c.getCourtNo()) && !isBlank(outlook.courtNo())) {
                    String room = outlook.courtNo().trim();
                    c.setCourtNo(room.length() > 30 ? room.substring(0, 30) : room);
                    changed = true;
                }
                if (changed) caseRepo.save(c);

                if (filing == null || miscRepo == null) return;
                for (MiscApplication a : miscRepo.findByLegalCase_Id(caseId)) {
                    if (!a.isPortalSynced() || filing.equals(a.getFilingDate())) continue;

                    boolean unset = a.getFilingDate() == null
                            || (a.getCreatedAt() != null && a.getFilingDate().equals(a.getCreatedAt().toLocalDate()));
                    if (!unset) continue;

                    a.setFilingDate(filing);
                    miscRepo.save(a);
                }
            });
        } catch (RuntimeException e) {
            log.warn("[refresh] case {}: misc. application details could not be filled in: {}", caseId, e.getMessage());
        }
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    // The next hearing date part of the Refresh button (unchanged rules, see the comments inside)
    private RefreshResult decideNextHearing(Case c, ScrapingService.CaseOutlook outlook, LocalDate today) {
        Long caseId = c.getId();

        // a closed case (Decided, Withdrawn...) only gets its history filled in, never a new next hearing
        if (CaseStatuses.isClosed(c.getStatus()) && !outlook.disposed()) {
            return new RefreshResult(caseId, c.getNextHearing(), c.getStatus(), c.getDecisionDate(),
                    "The case is " + c.getStatus() + ", its next hearing date was left as it is");
        }

        // disposed is checked first, same rule as execute()
        if (outlook.disposed()) {
            if (CaseStatuses.isClosed(c.getStatus())) {
                // Closed earlier (by hand, or before the outcome was read): only what is still empty is filled in
                fillDecisionInTx(caseId, outlook.history());
                return new RefreshResult(caseId, c.getNextHearing(), c.getStatus(), c.getDecisionDate(),
                        "eCourts shows the case as disposed (already marked " + c.getStatus() + ")");
            }
            markDecidedInTx(caseId, today, outlook.history());
            Case refreshed = caseRepo.findById(caseId).orElse(c);
            return new RefreshResult(caseId, refreshed.getNextHearing(), refreshed.getStatus(),
                    refreshed.getDecisionDate(),
                    "eCourts shows the case as disposed — marked as Decided");
        }

        LocalDate currentNext = c.getNextHearing();
        LocalDate ecourtsNext  = outlook.nextHearing();

        // adopt a date when the case has none yet
        if (ecourtsNext != null && currentNext == null) {
            adoptNextHearingInTx(caseId, ecourtsNext);
            Case refreshed = caseRepo.findById(caseId).orElse(c);
            return new RefreshResult(caseId, refreshed.getNextHearing(), refreshed.getStatus(),
                    refreshed.getDecisionDate(),
                    "Next hearing set from eCourts: " + ecourtsNext);
        }

        // The stored date is still upcoming, so that hearing has not been held: it must not be moved into the
        // history as "heard". The advocate can change it with Update if the court really rescheduled it
        if (ecourtsNext != null && currentNext != null && currentNext.isAfter(today)
                && !ecourtsNext.equals(currentNext)) {
            return new RefreshResult(caseId, currentNext, c.getStatus(), c.getDecisionDate(),
                    "eCourts shows " + ecourtsNext + " but your next hearing " + currentNext
                            + " has not come yet; use Update if the date was changed");
        }

        // A later date on eCourts is moved in, exactly like the scheduled run does
        if (ecourtsNext != null && currentNext != null && ecourtsNext.isAfter(currentNext)) {
            boolean moved = hearingService.applyEcourtsNextHearing(caseId, currentNext, ecourtsNext);
            Case refreshed = caseRepo.findById(caseId).orElse(c);
            return new RefreshResult(caseId, refreshed.getNextHearing(), refreshed.getStatus(),
                    refreshed.getDecisionDate(),
                    moved
                        ? "Moved to the next hearing date on eCourts: " + ecourtsNext
                        : "The case moved on meanwhile; the latest date is shown");
        }

        if (ecourtsNext != null && ecourtsNext.equals(currentNext)) {
            return new RefreshResult(caseId, currentNext, c.getStatus(), c.getDecisionDate(),
                    "eCourts shows the same next hearing date");
        }

        // eCourts shows an earlier date than the stored one (a past date that was already heard)
        if (ecourtsNext != null) {
            return new RefreshResult(caseId, c.getNextHearing(), c.getStatus(), c.getDecisionDate(),
                    "eCourts shows " + ecourtsNext + ", which is not later than the stored date, so nothing was changed");
        }

        return new RefreshResult(caseId, c.getNextHearing(), c.getStatus(), c.getDecisionDate(),
                "No new hearing date on eCourts yet");
    }

    // tiny transactional helpers so a concurrent change is never lost
    // decision is what eCourts shows (may be null); today is used only when eCourts gives no decision date
    private void markDecidedInTx(Long caseId, LocalDate today, EcourtsCaseService.Snapshot decision) {
        tx.executeWithoutResult(status -> {
            Case fresh = caseRepo.findById(caseId).orElse(null);
            if (fresh == null) return;
            if (CaseStatuses.isClosed(fresh.getStatus())) return;
            // The date the case was listed for stays in the hearing history, otherwise it drops off the calendar
            if (fresh.getNextHearing() != null && fresh.getUser() != null) {
                hearingService.recordHeard(fresh, fresh.getNextHearing(), fresh.getUser().getId());
            }
            fresh.setStatus(CaseStatuses.DECIDED);
            applyDecision(fresh, decision);
            if (fresh.getDecisionDate() == null) fresh.setDecisionDate(today);
            fresh.setNextHearing(null);
            fresh.setCauseListNo(null);
            fresh.setListingDate(null);
            caseRepo.save(fresh);
        });
    }

    private void fillDecisionInTx(Long caseId, EcourtsCaseService.Snapshot decision) {
        if (decision == null) return;
        tx.executeWithoutResult(status -> {
            Case fresh = caseRepo.findById(caseId).orElse(null);
            if (fresh != null && applyDecision(fresh, decision)) caseRepo.save(fresh);
        });
    }

    // Copies the Nature of Disposal and Decision Date from eCourts into empty fields only, so what the advocate
    // typed is kept. A Nature of Disposal that only says "disposed" gives way to one that says the result.
    // True when something changed
    static boolean applyDecision(Case c, EcourtsCaseService.Snapshot decision) {
        if (decision == null || !decision.disposed()) return false;

        boolean changed = false;
        String nature = decision.disposalType() == null ? "" : decision.disposalType().trim();
        boolean better = isBlank(c.getDisposalNature())
                || (DisposalOutcomes.isGeneric(c.getDisposalNature()) && !DisposalOutcomes.isGeneric(nature));
        if (better && !nature.isEmpty()) {
            c.setDisposalNature(nature.length() > 255 ? nature.substring(0, 255) : nature);
            changed = true;
        }
        if (c.getDecisionDate() == null && decision.decisionDate() != null) {
            c.setDecisionDate(decision.decisionDate());
            changed = true;
        }
        return changed;
    }

    private void adoptNextHearingInTx(Long caseId, LocalDate nextHearing) {
        tx.executeWithoutResult(status -> {
            Case fresh = caseRepo.findById(caseId).orElse(null);
            if (fresh == null) return;
            if (fresh.getNextHearing() != null) return;   // someone else set one meanwhile, keep theirs
            fresh.setNextHearing(nextHearing);
            fresh.setCauseListNo(null);
            fresh.setListingDate(null);
            caseRepo.save(fresh);
        });
    }

    private void pause() {
        if (delayMs <= 0) return;
        try {
            Thread.sleep(delayMs);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}