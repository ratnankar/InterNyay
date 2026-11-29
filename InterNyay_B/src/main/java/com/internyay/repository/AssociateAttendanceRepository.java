package com.internyay.repository;

import com.internyay.entity.AssociateAttendance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AssociateAttendanceRepository extends JpaRepository<AssociateAttendance, Long> {

    List<AssociateAttendance> findByAdvocateIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(
            Long advocateId, LocalDate from, LocalDate to);

    List<AssociateAttendance> findByAssociateIdAndAttendanceDateBetweenOrderByAttendanceDateAsc(
            Long associateId, LocalDate from, LocalDate to);

    List<AssociateAttendance> findByAdvocateIdAndAttendanceDateOrderByAssociateIdAsc(Long advocateId, LocalDate date);

    Optional<AssociateAttendance> findByAssociateIdAndAttendanceDate(Long associateId, LocalDate date);
}
