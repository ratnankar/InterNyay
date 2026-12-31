package com.internyay.repository;

import com.internyay.entity.ConsumerStation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ConsumerStationRepository extends JpaRepository<ConsumerStation, Long> {

    List<ConsumerStation> findAllByOrderBySortOrderAscIdAsc();

    void deleteByCommission_Id(Long commissionId);

    void deleteByPoliceStation_Id(Long policeStationId);

    void deleteByPoliceStation_SubDivision_Id(Long subDivisionId);

    void deleteByPoliceStation_SubDivision_IdIn(java.util.Collection<Long> subDivisionIds);
}
