package com.internyay.repository;

import com.internyay.entity.DistrictPdf;
import com.internyay.entity.RosterSection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DistrictPdfRepository extends JpaRepository<DistrictPdf, Long> {

    Optional<DistrictPdf> findBySectionAndDistrict(RosterSection section, String district);

    List<DistrictPdf> findBySectionOrderByCourtAscDistrictAsc(RosterSection section);

    List<DistrictPdf> findAllByOrderBySectionAscCourtAscDistrictAsc();

    long countByPdfStorageKey(String pdfStorageKey);
}
