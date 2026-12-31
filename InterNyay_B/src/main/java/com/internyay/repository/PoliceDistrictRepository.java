package com.internyay.repository;

import com.internyay.entity.PoliceDistrict;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PoliceDistrictRepository extends JpaRepository<PoliceDistrict, Long> {

    List<PoliceDistrict> findAllByOrderBySortOrderAscIdAsc();

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);
}
