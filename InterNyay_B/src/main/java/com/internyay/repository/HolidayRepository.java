package com.internyay.repository;

import com.internyay.entity.Holiday;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HolidayRepository extends JpaRepository<Holiday, Long> {

    List<Holiday> findAllByOrderByDateAsc();

    java.util.Optional<Holiday> findByDate(java.time.LocalDate date);

    boolean existsByDate(java.time.LocalDate date);
}
