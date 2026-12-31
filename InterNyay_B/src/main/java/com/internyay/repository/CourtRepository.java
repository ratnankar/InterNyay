package com.internyay.repository;

import com.internyay.entity.Court;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CourtRepository extends JpaRepository<Court, Long> {

    List<Court> findAllByOrderByIdAsc();

    List<Court> findByCourtAndDistrictAndMahilaCourtTrue(String court, String district);

    List<Court> findByMahilaCourtTrue();

    List<Court> findByJuvenileJusticeBoardTrue();

    boolean existsByCourtAndDistrictAndBuildingAndFloorAndCourtNo(String court, String district, String building, String floor, String courtNo);
}
