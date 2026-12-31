package com.internyay.service;

import com.internyay.entity.Case;
import com.internyay.entity.Hearing;
import com.internyay.entity.HearingDayLimit;
import com.internyay.entity.NoHearingDate;
import com.internyay.dto.HearingLimitsDto;
import com.internyay.dto.NoHearingDateDto;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.HearingDayLimitRepository;
import com.internyay.repository.HearingRepository;
import com.internyay.repository.MiscApplicationHearingRepository;
import com.internyay.repository.NoHearingDateRepository;
import com.internyay.repository.UserRepository;
import com.internyay.util.CaseStatuses;
import com.internyay.util.MiscHearings;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class HearingDayService {

    private static final DateTimeFormatter PRETTY =
            DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    public static final int MAX_DAILY_LIMIT = 200;

    public static final int MAX_REASON_LENGTH = 255;

    private final NoHearingDateRepository repo;
    private final HearingDayLimitRepository limitRepo;
    private final CaseRepository caseRepo;
    private final HearingRepository hearingRepo;
    private final UserRepository userRepo;
    private final MiscApplicationHearingRepository miscHearingRepo;

    public void assertAllowed(LocalDate date, Long userId) {
        assertAllowed(date, userId, null);
    }

    public void assertAllowed(LocalDate date, Long userId, Long caseId) {
        if (date == null) return;

        Integer limit = limitFor(date, userId);
        if (limit != null && countOn(date, userId, caseId) >= limit) {
            throw new IllegalArgumentException(
                    PRETTY.format(date) + " already has " + limit + " hearing" + (limit == 1 ? "" : "s")
                  + ", the daily limit — pick another date or raise the limit for this date from the calendar");
        }
    }

    public Integer limitFor(LocalDate date, Long userId) {
        return limitRepo.findByUserIdAndLimitDate(userId, date)
                .map(HearingDayLimit::getMaxHearings)
                .orElseGet(() -> userRepo.findById(userId).map(u -> u.getDailyHearingLimit()).orElse(null));
    }

    public int countOn(LocalDate date, Long userId, Long excludeCaseId) {
        Set<Long> caseIds = new HashSet<>();

        for (Case c : caseRepo.findByUser_IdAndNextHearing(userId, date)) caseIds.add(c.getId());
        for (Hearing h : hearingRepo.findWithCaseByUserAndDate(userId, date)) {
            if (CaseStatuses.WITHDRAWN_OUTCOME.equalsIgnoreCase(h.getOutcome() == null ? "" : h.getOutcome().trim())) continue;
            if (MiscHearings.isMiscOnly(h)) continue;
            caseIds.add(h.getLegalCase().getId());
        }

        caseIds.addAll(miscHearingRepo.caseIdsOnDate(userId, date));

        if (excludeCaseId != null) caseIds.remove(excludeCaseId);
        return caseIds.size();
    }

    @Transactional(readOnly = true)
    public HearingLimitsDto limits(Long userId) {
        Map<LocalDate, Integer> overrides = new LinkedHashMap<>();
        limitRepo.findByUserIdOrderByLimitDateAsc(userId)
                .forEach(l -> overrides.put(l.getLimitDate(), l.getMaxHearings()));

        Integer usual = userRepo.findById(userId).map(u -> u.getDailyHearingLimit()).orElse(null);
        return new HearingLimitsDto(usual, overrides);
    }

    @Transactional
    public void setDefaultLimit(Integer limit, Long userId) {
        if (limit != null && limit == 0) {
            throw new IllegalArgumentException(
                    "The usual daily limit cannot be 0 — set 0 on a single date to make it a no-hearing date");
        }
        validateLimit(limit);
        userRepo.findById(userId).ifPresent(u -> {
            u.setDailyHearingLimit(limit);
            userRepo.save(u);
        });
    }

    @Transactional
    public void setDateLimit(LocalDate date, Integer limit, Long userId) {
        if (date == null) throw new IllegalArgumentException("Date is required");
        if (limit == null) {
            resetDateLimit(date, userId);
            return;
        }
        validateLimit(limit);

        if (limit == 0) {
            mark(date, userId);
            return;
        }

        repo.deleteByUserIdAndBlockedDate(userId, date);
        HearingDayLimit row = limitRepo.findByUserIdAndLimitDate(userId, date)
                .orElseGet(() -> new HearingDayLimit(userId, date, limit));
        row.setMaxHearings(limit);
        limitRepo.save(row);
    }

    @Transactional
    public void resetDateLimit(LocalDate date, Long userId) {
        limitRepo.deleteByUserIdAndLimitDate(userId, date);
        repo.deleteByUserIdAndBlockedDate(userId, date);
    }

    private void validateLimit(Integer limit) {
        if (limit == null) return;
        if (limit < 0 || limit > MAX_DAILY_LIMIT) {
            throw new IllegalArgumentException(
                    "The daily hearing limit must be between 0 and " + MAX_DAILY_LIMIT);
        }
    }

    public List<LocalDate> list(Long userId) {
        return repo.findByUserIdOrderByBlockedDateAsc(userId).stream()
                .map(NoHearingDate::getBlockedDate)
                .toList();
    }

    public List<NoHearingDateDto> listWithReasons(Long userId) {
        return repo.findByUserIdOrderByBlockedDateAsc(userId).stream()
                .map(n -> new NoHearingDateDto(n.getBlockedDate(), n.getReason()))
                .toList();
    }

    @Transactional
    public LocalDate mark(LocalDate date, Long userId) {
        return mark(date, null, userId);
    }

    @Transactional
    public LocalDate mark(LocalDate date, String reason, Long userId) {
        if (date == null) throw new IllegalArgumentException("Date is required");
        String cleaned = cleanReason(reason);
        limitRepo.deleteByUserIdAndLimitDate(userId, date);
        if (!repo.existsByUserIdAndBlockedDate(userId, date)) {
            repo.save(new NoHearingDate(userId, date, cleaned));
        } else if (reason != null) {
            repo.findByUserIdAndBlockedDate(userId, date).ifPresent(n -> {
                n.setReason(cleaned);
                repo.save(n);
            });
        }
        return date;
    }

    private String cleanReason(String reason) {
        if (reason == null) return null;
        String r = reason.trim();
        if (r.isEmpty()) return null;
        if (r.length() > MAX_REASON_LENGTH) {
            throw new IllegalArgumentException("The reason can be at most " + MAX_REASON_LENGTH + " characters");
        }
        return r;
    }

    @Transactional
    public void unmark(LocalDate date, Long userId) {
        repo.deleteByUserIdAndBlockedDate(userId, date);
    }
}
