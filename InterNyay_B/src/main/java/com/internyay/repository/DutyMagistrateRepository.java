package com.internyay.repository;

import com.internyay.entity.DutyMagistrate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface DutyMagistrateRepository extends JpaRepository<DutyMagistrate, Long> {

    @Query("""
        SELECT d FROM DutyMagistrate d
        WHERE (:court IS NULL OR d.court = :court)
        AND (:district IS NULL OR d.district = :district)
        ORDER BY d.court, d.district, d.id
        """)
    List<DutyMagistrate> findByFilters(String court, String district);

    List<DutyMagistrate> findByJudgeId(Long judgeId);
}
