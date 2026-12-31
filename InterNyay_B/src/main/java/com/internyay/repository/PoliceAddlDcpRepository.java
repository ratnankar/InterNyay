package com.internyay.repository;

import com.internyay.entity.PoliceAddlDcp;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PoliceAddlDcpRepository extends JpaRepository<PoliceAddlDcp, Long> {

    List<PoliceAddlDcp> findAllByOrderBySortOrderAscIdAsc();

    void deleteByDistrict_Id(Long districtId);
}
