package com.internyay.controller;

import com.internyay.dto.AttendanceDayRequest;
import com.internyay.dto.AttendanceDto;
import com.internyay.service.AttendanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceService attendanceService;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<List<AttendanceDto>> month(@RequestParam(required = false) String month) {
        return ResponseEntity.ok(attendanceService.month(
                auth.currentUserId(), auth.currentAccountId(), auth.isAssociate(), month));
    }

    @PutMapping("/day")
    public ResponseEntity<List<AttendanceDto>> markDay(@Valid @RequestBody AttendanceDayRequest req) {
        if (auth.isAssociate()) {
            throw new AccessDeniedException("Only the advocate can mark attendance");
        }
        return ResponseEntity.ok(attendanceService.markDay(auth.currentAccountId(), auth.currentAccountId(), req));
    }
}
