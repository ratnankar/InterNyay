package com.internyay.service;

import com.internyay.entity.Case;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.HearingRepository;
import com.internyay.service.CauseListService.CaseLookup;
import com.internyay.service.DistrictCauseListRelayService.CaseOutcome;
import com.internyay.service.DistrictCauseListRelayService.CaseRefresh;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
@Slf4j
public class CaseCauseListRefreshService {

    private static final Duration COOLDOWN = Duration.ofSeconds(30);

    public enum Status { UPDATED, UNCHANGED, NOT_LISTED, NOT_PUBLISHED, TRY_AGAIN, UNSUPPORTED, FAILED }

    public record Result(Long caseId, LocalDate date, Status status, Integer causeListNo, String message) {}

    private record Recent(long at, Result result) {}

    private final CaseRepository caseRepo;
    private final HearingRepository hearingRepo;
    private final CauseListService pdfLists;
    private final DistrictCauseListRelayService districtLists;
    private final ManualCaptchaDesk captchaDesk;

    private final Map<String, Recent> recent = new ConcurrentHashMap<>();

    public Object refresh(Long caseId, Long userId, LocalDate date) {
        Case c = caseRepo.findById(caseId).orElseThrow(() -> new NoSuchElementException("Case not found"));

        if (!c.getUser().getId().equals(userId)) throw new SecurityException("Forbidden");

        String key = caseId + "|" + date;
        long now = System.nanoTime();
        Recent last = recent.get(key);

        if (last != null && now - last.at() < COOLDOWN.toNanos()) return last.result();

        Object answer = lookUp(c, date, userId);

        if (answer instanceof Result result && result.status() != Status.TRY_AGAIN && result.status() != Status.FAILED) {
            remember(key, result);
        }
        return answer;
    }

    private void remember(String key, Result result) {
        long now = System.nanoTime();
        recent.put(key, new Recent(now, result));
        recent.values().removeIf(r -> now - r.at() > COOLDOWN.toNanos());
    }

    private Object lookUp(Case c, LocalDate date, Long userId) {
        Integer before = savedNumber(c, date);

        try {
            Integer found;

            if (c.getCourtPlace() == null) {
                return result(c, date, Status.UNSUPPORTED, before, "Select the court of this case to look up the cause list");
            }

            if (c.getCourtPlace().isHighCourt() && !pdfLists.readsFromPdf(c)) {
                return result(c, date, Status.UNSUPPORTED, before, "The cause list of this court cannot be looked up here");
            }

            if (pdfLists.readsFromPdf(c)) {
                if (c.getCaseNo() == null || c.getCaseNo().isBlank()) {
                    return result(c, date, Status.UNSUPPORTED, before, "Add the case number to look up the cause list");
                }

                if (!pdfLists.hasSearchableCaseNo(c)) {
                    return result(c, date, Status.UNSUPPORTED, before,
                            "The case number needs its type, number and year (like W.P.(C) 1234/2024) to be found in the cause list");
                }

                CaseLookup lookup = pdfLists.lookUpCase(c, date);

                if (!lookup.listPublished()) {
                    return result(c, date, Status.NOT_PUBLISHED, before, "The court has not published the cause list for this date yet");
                }
                if (lookup.itemNo() == null) {
                    return result(c, date, Status.NOT_LISTED, before, "This case is not in the cause list for this date");
                }

                found = lookup.itemNo();
                save(c, date, found);
            } else {
                CaseRefresh r = districtLists.refreshOne(c, date);

                if (r.outcome() == CaseOutcome.NEEDS_CAPTCHA && r.ticket() != null) {
                    DistrictCauseListRelayService.Ticket ticket = r.ticket();
                    String key = c.getId() + "|" + date;
                    return captchaDesk.open(userId, ticket.image(), ticket.submit(), result -> {
                        Result done = fromDistrict(c, date, before, ticket.finish().apply(result));
                        if (done.status() != Status.TRY_AGAIN && done.status() != Status.FAILED) remember(key, done);
                        return done;
                    }, "");
                }

                return fromDistrict(c, date, before, r);
            }

            Status status = found.equals(before) ? Status.UNCHANGED : Status.UPDATED;
            return result(c, date, status, found, status == Status.UNCHANGED
                    ? "Cause list number is already up to date" : "Cause list number updated");
        } catch (RuntimeException e) {
            log.warn("Cause list refresh for case {} on {} failed: {}", c.getId(), date, e.getMessage());
            return result(c, date, Status.FAILED, before, "Could not read the cause list right now, try again in a while");
        }
    }

    private void save(Case c, LocalDate date, Integer itemNo) {
        if (date.equals(c.getNextHearing())) caseRepo.saveCauseListNo(itemNo, date, List.of(c.getId()));
        hearingRepo.saveCauseListNo(itemNo, date, List.of(c.getId()));
    }

    private Integer savedNumber(Case c, LocalDate date) {
        return date.equals(c.getListingDate()) ? c.getCauseListNo() : null;
    }

    private Result fromDistrict(Case c, LocalDate date, Integer before, CaseRefresh r) {
        switch (r.outcome()) {
            case NEEDS_CAPTCHA:
                return result(c, date, Status.TRY_AGAIN, before, r.message());
            case UNSUPPORTED:
                return result(c, date, Status.UNSUPPORTED, before, r.message());
            case FAILED:
                return result(c, date, Status.FAILED, before, "Could not read the cause list: " + r.message());
            case NOT_LISTED:
                return result(c, date, Status.NOT_LISTED, before, r.message());
            default: {
                boolean same = r.serial().equals(before);
                return result(c, date, same ? Status.UNCHANGED : Status.UPDATED, r.serial(),
                        same ? "Cause list number is already up to date" : "Cause list number updated");
            }
        }
    }

    private Result result(Case c, LocalDate date, Status status, Integer number, String message) {
        return new Result(c.getId(), date, status, number, message);
    }
}
