package com.internyay.repository;

import com.internyay.entity.PoliceStation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;

public interface PoliceStationRepository extends JpaRepository<PoliceStation, Long> {

    @Query("SELECT s.id FROM PoliceStation s WHERE LOWER(s.name) = LOWER(:name)")
    List<Long> idsByName(String name);

    @Query("""
        SELECT s.id FROM PoliceStation s
        WHERE LOWER(s.name) = LOWER(:name)
        AND LOWER(s.subDivision.district.court) = LOWER(:court)
        """)
    List<Long> idsByNameAndCourt(String name, String court);

    @Query("SELECT s.id FROM PoliceStation s WHERE REPLACE(REPLACE(REPLACE(LOWER(s.name), ' ', ''), '.', ''), '-', '') = :key")
    List<Long> idsByNameKey(String key);

    @Query("""
        SELECT s.id FROM PoliceStation s
        WHERE REPLACE(REPLACE(REPLACE(LOWER(s.name), ' ', ''), '.', ''), '-', '') = :key
        AND LOWER(s.subDivision.district.court) = LOWER(:court)
        """)
    List<Long> idsByNameKeyAndCourt(String key, String court);

    List<PoliceStation> findAllByOrderBySortOrderAscIdAsc();

    void deleteBySubDivision_Id(Long subDivisionId);

    void deleteBySubDivision_IdIn(Collection<Long> subDivisionIds);

    boolean existsBySubDivision_IdAndNameIgnoreCase(Long subDivisionId, String name);

    boolean existsBySubDivision_IdAndNameIgnoreCaseAndIdNot(Long subDivisionId, String name, Long id);
}
