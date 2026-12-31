package com.internyay.repository;

import com.internyay.entity.MiscApplicationHearing;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MiscApplicationHearingRepository extends JpaRepository<MiscApplicationHearing, Long> {

    List<MiscApplicationHearing> findByMiscApplicationIdInOrderByHearingDateDesc(Collection<Long> applicationIds);

    Optional<MiscApplicationHearing> findByMiscApplicationIdAndHearingDate(Long applicationId, LocalDate date);

    boolean existsByMiscApplicationIdAndHearingDate(Long applicationId, LocalDate date);

    @Query("""
        SELECT DISTINCT a.legalCase.id FROM MiscApplicationHearing h, MiscApplication a
        WHERE h.miscApplicationId = a.id AND a.user.id = :userId AND h.hearingDate = :date
        """)
    List<Long> caseIdsOnDate(@Param("userId") Long userId, @Param("date") LocalDate date);

    @Query("""
        SELECT a.legalCase.id, COUNT(h) FROM MiscApplicationHearing h, MiscApplication a
        WHERE h.miscApplicationId = a.id AND a.user.id = :userId
        GROUP BY a.legalCase.id
        """)
    List<Object[]> countByCase(@Param("userId") Long userId);

    @Query("""
        SELECT DISTINCT h.hearingDate, a.legalCase.id FROM MiscApplicationHearing h, MiscApplication a
        WHERE h.miscApplicationId = a.id AND a.user.id = :userId AND h.hearingDate IS NOT NULL
        """)
    List<Object[]> caseIdsByDate(@Param("userId") Long userId);
}
