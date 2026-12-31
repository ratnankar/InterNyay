package com.internyay.repository;

import com.internyay.entity.DocumentMeta;
import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DocumentRepository extends JpaRepository<DocumentMeta, String> {

    List<DocumentMeta> findByCaseIdOrderByUploadedAtDesc(Long caseId);

    List<DocumentMeta> findByClientIdOrderByUploadedAtDesc(Long clientId);

    List<DocumentMeta> findByUserIdOrderByUploadedAtDesc(Long userId);

    List<DocumentMeta> findByUserIdAndMediationIdIsNullOrderByUploadedAtDesc(Long userId);

    List<DocumentMeta> findByMediationIdOrderByUploadedAtAsc(Long mediationId);

    List<DocumentMeta> findByMediationIdIn(Collection<Long> mediationIds);

    List<DocumentMeta> findByCaseIdIn(Collection<Long> caseIds);

    List<DocumentMeta> findByMiscApplicationIdOrderByUploadedAtAsc(Long miscApplicationId);

    List<DocumentMeta> findByMiscApplicationIdIn(Collection<Long> miscApplicationIds);

    List<DocumentMeta> findByUserIdAndCaseIdIsNullAndClientIdIsNullAndMediationIdIsNullOrderByUploadedAtDesc(Long userId);

    Optional<DocumentMeta> findByUserIdAndClientUploadId(Long userId, String clientUploadId);

    @Query("""
            select d from DocumentMeta d
            where d.userId = :userId
              and d.source = 'MOBILE_SCAN'
              and (:caseId is null or d.caseId = :caseId)
              and (:clientId is null or d.clientId = :clientId)
              and (:docType is null or d.type = :docType)
              and (:fromAt is null or d.uploadedAt >= :fromAt)
              and (:toAt is null or d.uploadedAt < :toAt)
              and (:pattern is null or lower(d.name) like :pattern
                   or exists (select 1 from DocumentText t where t.documentId = d.id and lower(t.text) like :pattern))
            """)
    Page<DocumentMeta> searchScans(@Param("userId") Long userId,
                                   @Param("pattern") String pattern,
                                   @Param("caseId") Long caseId,
                                   @Param("clientId") Long clientId,
                                   @Param("docType") String docType,
                                   @Param("fromAt") LocalDateTime fromAt,
                                   @Param("toAt") LocalDateTime toAt,
                                   Pageable pageable);
}
