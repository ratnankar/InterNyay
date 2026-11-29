package com.internyay.service;

import com.internyay.dto.AttendanceDayRequest;
import com.internyay.dto.AttendanceDto;
import com.internyay.dto.AttendanceEntryRequest;
import com.internyay.entity.AssociateAttendance;
import com.internyay.entity.AttendanceStatus;
import com.internyay.entity.User;
import com.internyay.repository.AssociateAttendanceRepository;
import com.internyay.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AttendanceService {

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

    private final AssociateAttendanceRepository attendanceRepo;
    private final UserRepository userRepo;

    @Transactional(readOnly = true)
    public List<AttendanceDto> month(Long advocateId, Long accountId, boolean associate, String monthText) {
        YearMonth month = parseMonth(monthText);
        LocalDate from = month.atDay(1);
        LocalDate to = month.atEndOfMonth();
        List<AssociateAttendance> rows = associate
                ? attendanceRepo.findByAssociateIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(accountId, from, to)
                : attendanceRepo.findByAdvocateIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(advocateId, from, to);
        return rows.stream().map(AttendanceDto::from).toList();
    }

    @Transactional
    public List<AttendanceDto> markDay(Long advocateId, Long markerId, AttendanceDayRequest req) {
        LocalDate date = req.getDate();

        Set<Long> team = userRepo.findByAdvocate_IdOrderByCreatedAtDesc(advocateId).stream()
                .map(User::getId)
                .collect(Collectors.toSet());

        Map<Long, AttendanceEntryRequest> latest = new LinkedHashMap<>();
        for (AttendanceEntryRequest entry : req.getEntries()) {
            if (!team.contains(entry.getAssociateId())) {
                throw new NoSuchElementException("Associate not found");
            }
            latest.put(entry.getAssociateId(), entry);
        }

        latest.values().forEach(entry -> apply(advocateId, markerId, date, entry));

        return attendanceRepo.findByAdvocateIdAndAttendanceDateOrderByAssociateIdAsc(advocateId, date).stream()
                .map(AttendanceDto::from)
                .toList();
    }

    private void apply(Long advocateId, Long markerId, LocalDate date, AttendanceEntryRequest entry) {
        Optional<AssociateAttendance> existing =
                attendanceRepo.findByAssociateIdAndAttendanceDate(entry.getAssociateId(), date);

        if (entry.getStatus() == null || entry.getStatus().isBlank()) {
            existing.ifPresent(attendanceRepo::delete);
            return;
        }

        AttendanceStatus status = AttendanceStatus.parse(entry.getStatus());
        if (date.isAfter(LocalDate.now(INDIA)) && status != AttendanceStatus.LEAVE) {
            throw new IllegalArgumentException("Only leave can be marked for a future date");
        }
        AssociateAttendance row = existing.orElseGet(AssociateAttendance::new);
        row.setAdvocateId(advocateId);
        row.setAssociateId(entry.getAssociateId());
        row.setAttendanceDate(date);
        row.setStatus(status.name());
        row.setNote(blankToNull(entry.getNote()));
        row.setMarkedById(markerId);
        attendanceRepo.save(row);
    }

    private YearMonth parseMonth(String text) {
        if (text == null || text.isBlank()) {
            return YearMonth.now(INDIA);
        }
        try {
            return YearMonth.parse(text.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Month must be in the format YYYY-MM");
        }
    }

    private String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
