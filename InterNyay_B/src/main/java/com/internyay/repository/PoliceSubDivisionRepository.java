package com.internyay.repository;

import com.internyay.entity.PoliceSubDivision;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PoliceSubDivisionRepository extends JpaRepository<PoliceSubDivision, Long> {

    List<PoliceSubDivision> findAllByOrderBySortOrderAscIdAsc();

    List<PoliceSubDivision> findByDistrict_Id(Long districtId);

    boolean existsByDistrict_IdAndAcpIgnoreCase(Long districtId, String acp);

    boolean existsByDistrict_IdAndAcpIgnoreCaseAndIdNot(Long districtId, String acp, Long id);
}
