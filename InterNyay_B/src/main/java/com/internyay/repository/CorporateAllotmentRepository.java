package com.internyay.repository;

import com.internyay.entity.CorporateAllotment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CorporateAllotmentRepository extends JpaRepository<CorporateAllotment, Long> {

    List<CorporateAllotment> findByCorporateIdOrderByIdDesc(Long corporateId);

    List<CorporateAllotment> findByCorporateId(Long corporateId);

    List<CorporateAllotment> findByAdvocate_IdOrderByIdDesc(Long advocateId);

    long countByAdvocate_Id(Long advocateId);

    void deleteByAdvocate_Id(Long advocateId);

    void deleteByCorporateId(Long corporateId);
}
