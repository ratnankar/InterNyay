package com.internyay.controller;

import com.internyay.dto.HearingLimitRequest;
import com.internyay.dto.HearingLimitsDto;
import com.internyay.service.HearingDayService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/hearing-limits")
@RequiredArgsConstructor
public class HearingLimitController {

    private final HearingDayService hearingDays;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<HearingLimitsDto> get() {
        return ResponseEntity.ok(hearingDays.limits(auth.currentUserId()));
    }

    @PutMapping("/default")
    public ResponseEntity<HearingLimitsDto> setDefault(@RequestBody HearingLimitRequest req) {
        hearingDays.setDefaultLimit(req.getLimit(), auth.currentUserId());
        return ResponseEntity.ok(hearingDays.limits(auth.currentUserId()));
    }

    @PutMapping("/{date}")
    public ResponseEntity<HearingLimitsDto> setForDate(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestBody HearingLimitRequest req) {
        hearingDays.setDateLimit(date, req.getLimit(), auth.currentUserId());
        return ResponseEntity.ok(hearingDays.limits(auth.currentUserId()));
    }

    @DeleteMapping("/{date}")
    public ResponseEntity<HearingLimitsDto> resetDate(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        hearingDays.resetDateLimit(date, auth.currentUserId());
        return ResponseEntity.ok(hearingDays.limits(auth.currentUserId()));
    }
}
