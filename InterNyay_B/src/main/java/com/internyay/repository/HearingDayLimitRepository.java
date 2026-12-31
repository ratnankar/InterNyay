package com.internyay.repository;

import com.internyay.entity.HearingDayLimit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface HearingDayLimitRepository extends JpaRepository<HearingDayLimit, Long> {

    List<HearingDayLimit> findByUserIdOrderByLimitDateAsc(Long userId);

    Optional<HearingDayLimit> findByUserIdAndLimitDate(Long userId, LocalDate limitDate);

    void deleteByUserIdAndLimitDate(Long userId, LocalDate limitDate);

    void deleteByUserId(Long userId);
}
