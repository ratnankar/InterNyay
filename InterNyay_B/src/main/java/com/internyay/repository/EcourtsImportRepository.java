package com.internyay.repository;

import com.internyay.entity.EcourtsImport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EcourtsImportRepository extends JpaRepository<EcourtsImport, Long> {

    Optional<EcourtsImport> findByAccountId(Long accountId);

    void deleteByAccountId(Long accountId);
}
