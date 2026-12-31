package com.internyay.repository;

import com.internyay.entity.CourtCalendar;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CourtCalendarRepository extends JpaRepository<CourtCalendar, Long> {

    Optional<CourtCalendar> findByYear(Integer year);

    List<CourtCalendar> findAllByOrderByYearDesc();
}
