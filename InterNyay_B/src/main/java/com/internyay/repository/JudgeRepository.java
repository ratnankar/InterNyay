package com.internyay.repository;

import com.internyay.dto.JudgeCourtNoDto;
import com.internyay.dto.JudgeSeatDto;
import com.internyay.entity.Judge;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface JudgeRepository extends JpaRepository<Judge, Long> {

    @Query("""
        SELECT j FROM Judge j
        WHERE j.active = true
        AND (:court IS NULL OR j.court = :court)
        AND (:district IS NULL OR j.district = :district)
        ORDER BY j.court, j.district, j.profile.name
        """)
    List<Judge> findByFilters(String court, String district);

    @Query("""
        SELECT j FROM Judge j
        WHERE j.active = true
        AND LOWER(j.profile.name) LIKE :pattern
        AND j.profile.vacant = false
        AND (:court IS NULL OR j.court = :court)
        AND (:district IS NULL OR j.district = :district)
        ORDER BY j.profile.name, j.court, j.district
        """)
    List<Judge> searchByName(String pattern, String court, String district);

    @Query("""
        SELECT new com.internyay.dto.JudgeCourtNoDto(j.courtRoomNo, j.profile.name, j.building, j.floor, j.virtualCourtLink)
        FROM Judge j
        WHERE j.active = true
        AND j.courtRoomNo IS NOT NULL AND j.courtRoomNo <> ''
        AND (:court IS NULL OR j.court = :court)
        AND (:district IS NULL OR j.district = :district)
        ORDER BY j.courtRoomNo, j.profile.name
        """)
    List<JudgeCourtNoDto> findCourtNumbers(String court, String district);

    @Query("""
        SELECT new com.internyay.dto.JudgeSeatDto(j.id, j.profile.id, j.profile.name, j.court, j.district, j.building, j.floor, j.courtRoomNo)
        FROM Judge j
        WHERE j.active = true
        """)
    List<JudgeSeatDto> findAllSeats();

    List<Judge> findByCourtIdAndCourtRoomNoIgnoreCaseAndActiveTrue(Long courtId, String courtRoomNo);

    List<Judge> findByCourtAndDistrictAndCourtRoomNoIgnoreCaseAndActiveTrue(String court, String district, String courtRoomNo);

    List<Judge> findByProfileIdAndActiveTrue(Long profileId);

    boolean existsByProfileId(Long profileId);

    List<Judge> findByCourtAndDistrictAndCourtCodeIgnoreCaseAndActiveTrue(String court, String district, String courtCode);

    long countByActiveTrue();
}
