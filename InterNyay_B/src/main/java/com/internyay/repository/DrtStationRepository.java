package com.internyay.repository;

import com.internyay.entity.DrtStation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DrtStationRepository extends JpaRepository<DrtStation, Long> {

    List<DrtStation> findAllByOrderBySortOrderAscIdAsc();

    void deleteByTribunal_Id(Long tribunalId);

    void deleteByPoliceStation_Id(Long policeStationId);

    void deleteByPoliceStation_SubDivision_Id(Long subDivisionId);

    void deleteByPoliceStation_SubDivision_IdIn(java.util.Collection<Long> subDivisionIds);
}
