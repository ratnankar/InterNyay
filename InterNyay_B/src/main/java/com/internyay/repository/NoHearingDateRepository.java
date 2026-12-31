package com.internyay.repository;

import com.internyay.entity.NoHearingDate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface NoHearingDateRepository extends JpaRepository<NoHearingDate, Long> {

    List<NoHearingDate> findByUserIdOrderByBlockedDateAsc(Long userId);

    Optional<NoHearingDate> findByUserIdAndBlockedDate(Long userId, LocalDate blockedDate);

    boolean existsByUserIdAndBlockedDate(Long userId, LocalDate blockedDate);

    void deleteByUserIdAndBlockedDate(Long userId, LocalDate blockedDate);

    void deleteByUserId(Long userId);
}
