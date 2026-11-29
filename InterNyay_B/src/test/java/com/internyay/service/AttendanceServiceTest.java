package com.internyay.service;

import com.internyay.dto.AttendanceDayRequest;
import com.internyay.dto.AttendanceDto;
import com.internyay.dto.AttendanceEntryRequest;
import com.internyay.entity.AssociateAttendance;
import com.internyay.entity.User;
import com.internyay.repository.AssociateAttendanceRepository;
import com.internyay.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AttendanceServiceTest {

    private static final Long ADVOCATE = 1L;
    private static final Long ASSOCIATE = 2L;
    private static final Long STRANGER = 99L;
    private static final LocalDate DAY = LocalDate.now(ZoneId.of("Asia/Kolkata")).minusDays(1);

    @Mock private AssociateAttendanceRepository attendanceRepo;
    @Mock private UserRepository userRepo;

    private AttendanceService service;

    @BeforeEach
    void setUp() {
        service = new AttendanceService(attendanceRepo, userRepo);
        User associate = new User();
        associate.setId(ASSOCIATE);
        when(userRepo.findByAdvocate_IdOrderByCreatedAtDesc(ADVOCATE)).thenReturn(List.of(associate));
        when(attendanceRepo.findByAssociateIdAndAttendanceDate(any(), any())).thenReturn(Optional.empty());
        when(attendanceRepo.findByAdvocateIdAndAttendanceDateOrderByAssociateIdAsc(any(), any())).thenReturn(List.of());
    }

    private AttendanceDayRequest request(LocalDate date, Long associateId, String status, String note) {
        AttendanceEntryRequest entry = new AttendanceEntryRequest();
        entry.setAssociateId(associateId);
        entry.setStatus(status);
        entry.setNote(note);
        AttendanceDayRequest req = new AttendanceDayRequest();
        req.setDate(date);
        req.setEntries(List.of(entry));
        return req;
    }

    @Test
    void marksANewDay() {
        service.markDay(ADVOCATE, ADVOCATE, request(DAY, ASSOCIATE, "present", "  On time  "));

        ArgumentCaptor<AssociateAttendance> saved = ArgumentCaptor.forClass(AssociateAttendance.class);
        verify(attendanceRepo).save(saved.capture());
        assertThat(saved.getValue().getStatus()).isEqualTo("PRESENT");
        assertThat(saved.getValue().getNote()).isEqualTo("On time");
        assertThat(saved.getValue().getAdvocateId()).isEqualTo(ADVOCATE);
        assertThat(saved.getValue().getAssociateId()).isEqualTo(ASSOCIATE);
        assertThat(saved.getValue().getAttendanceDate()).isEqualTo(DAY);
    }

    @Test
    void updatesAnExistingMarkInsteadOfAddingAnother() {
        AssociateAttendance existing = new AssociateAttendance();
        existing.setStatus("ABSENT");
        when(attendanceRepo.findByAssociateIdAndAttendanceDate(ASSOCIATE, DAY)).thenReturn(Optional.of(existing));

        service.markDay(ADVOCATE, ADVOCATE, request(DAY, ASSOCIATE, "HALF_DAY", null));

        verify(attendanceRepo).save(existing);
        assertThat(existing.getStatus()).isEqualTo("HALF_DAY");
        assertThat(existing.getNote()).isNull();
    }

    @Test
    void aBlankStatusClearsTheMark() {
        AssociateAttendance existing = new AssociateAttendance();
        when(attendanceRepo.findByAssociateIdAndAttendanceDate(ASSOCIATE, DAY)).thenReturn(Optional.of(existing));

        service.markDay(ADVOCATE, ADVOCATE, request(DAY, ASSOCIATE, "", null));

        verify(attendanceRepo).delete(existing);
        verify(attendanceRepo, never()).save(any());
    }

    @Test
    void refusesAFutureDate() {
        LocalDate tomorrow = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1);

        assertThatThrownBy(() -> service.markDay(ADVOCATE, ADVOCATE, request(tomorrow, ASSOCIATE, "PRESENT", null)))
                .isInstanceOf(IllegalArgumentException.class);
        verify(attendanceRepo, never()).save(any());
    }

    @Test
    void allowsLeaveOnAFutureDate() {
        LocalDate tomorrow = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1);

        service.markDay(ADVOCATE, ADVOCATE, request(tomorrow, ASSOCIATE, "LEAVE", "Family function"));

        verify(attendanceRepo).save(any(AssociateAttendance.class));
    }

    @Test
    void refusesAPersonWhoIsNotOnTheTeam() {
        assertThatThrownBy(() -> service.markDay(ADVOCATE, ADVOCATE, request(DAY, STRANGER, "PRESENT", null)))
                .isInstanceOf(NoSuchElementException.class);
        verify(attendanceRepo, never()).save(any());
    }

    @Test
    void refusesAnUnknownStatus() {
        assertThatThrownBy(() -> service.markDay(ADVOCATE, ADVOCATE, request(DAY, ASSOCIATE, "LATE", null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void anAssociateOnlyReadsTheirOwnMonth() {
        AssociateAttendance row = new AssociateAttendance();
        row.setAssociateId(ASSOCIATE);
        row.setAttendanceDate(DAY);
        row.setStatus("PRESENT");
        when(attendanceRepo.findByAssociateIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(any(), any(), any()))
                .thenReturn(List.of(row));

        List<AttendanceDto> rows = service.month(ADVOCATE, ASSOCIATE, true, DAY.toString().substring(0, 7));

        assertThat(rows).hasSize(1);
        verify(attendanceRepo, never())
                .findByAdvocateIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(any(), any(), any());
    }

    @Test
    void refusesABadMonth() {
        assertThatThrownBy(() -> service.month(ADVOCATE, ADVOCATE, false, "11-2026"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
