package com.internyay.repository;

import com.internyay.entity.Case;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public interface CaseRepository extends JpaRepository<Case, Long> {

    boolean existsByUser_IdAndCaseNoIgnoreCase(Long userId, String caseNo);

    boolean existsByUser_IdAndCnrNoIgnoreCase(Long userId, String cnrNo);

    java.util.Optional<Case> findFirstByUser_IdAndCnrNoIgnoreCase(Long userId, String cnrNo);

    @Query("SELECT c.user.id, UPPER(c.cnrNo) FROM Case c WHERE c.user.id IN :userIds AND c.cnrNo IS NOT NULL")
    List<Object[]> cnrNosOfUsers(java.util.Collection<Long> userIds);

    @Query("""
        SELECT c FROM Case c
        WHERE c.user.id = :userId
        AND c.miscPortal = false
        AND (:search IS NULL OR LOWER(c.title) LIKE LOWER(CONCAT('%',:search,'%'))
             OR LOWER(c.caseNo) LIKE LOWER(CONCAT('%',:search,'%')))
        AND (:status IS NULL OR c.status = :status)
        AND (:type IS NULL OR c.caseNature = :type)
        AND (:clientId IS NULL OR c.client.id = :clientId
             OR EXISTS (SELECT 1 FROM c.additionalClients ac WHERE ac.id = :clientId))
        """)
    Page<Case> findByFilters(Long userId, String search, String status, String type,
                             Long clientId, Pageable pageable);

    @Query("""
        SELECT c FROM Case c
        WHERE c.user.id = :userId
        AND (c.client.id = :clientId
             OR EXISTS (SELECT 1 FROM c.additionalClients ac WHERE ac.id = :clientId))
        """)
    List<Case> findAllOfClient(Long userId, Long clientId);

    List<Case> findByUser_Id(Long userId);

    void deleteByUser_Id(Long userId);

    List<Case> findByUser_IdAndNextHearing(Long userId, LocalDate nextHearing);

    @EntityGraph(attributePaths = {"client", "additionalClients", "user", "courtPlace"})
    List<Case> findByNextHearing(LocalDate nextHearing);

    interface HearingDateDue {
        Long getId();
        Long getUserId();
        String getCnrNo();
    }

    @Query("""
        SELECT c.id AS id, c.user.id AS userId, c.cnrNo AS cnrNo FROM Case c
        WHERE c.nextHearing = :date
        AND c.cnrNo IS NOT NULL AND TRIM(c.cnrNo) <> ''
        AND (c.status IS NULL OR c.status NOT IN ('Decided', 'Withdrawn'))
        ORDER BY c.id
        """)
    List<HearingDateDue> findOpenWithCnrListedOn(LocalDate date);

    @Query("""
        SELECT c.id AS id, c.user.id AS userId, c.cnrNo AS cnrNo FROM Case c
        WHERE c.status = 'Decided'
        AND c.cnrNo IS NOT NULL AND TRIM(c.cnrNo) <> ''
        AND (c.disposalNature IS NULL OR TRIM(c.disposalNature) = '' OR UPPER(c.disposalNature) LIKE '%DISPOSED%')
        ORDER BY CASE WHEN c.disposalNature IS NULL OR TRIM(c.disposalNature) = '' THEN 0 ELSE 1 END, c.id
        """)
    List<HearingDateDue> findDecidedWithoutDisposalResult();

    @Transactional
    @Modifying
    @Query(value = "UPDATE cases SET listing_no = :causeListNo, listing_date = :listingDate WHERE id IN (:ids)",
            nativeQuery = true)
    int saveCauseListNo(Integer causeListNo, LocalDate listingDate, List<Long> ids);

    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "UPDATE cases SET case_no = NULL, cnr_no = NULL, deleted = 0 WHERE user_id = :userId AND deleted = 1", nativeQuery = true)
    int releaseKeysAndUndeleteAllOfUser(Long userId);

    @Query(value = """
        SELECT c.id FROM cases c
        WHERE c.deleted = 1
        AND (c.client_id = :clientId
             OR c.id IN (SELECT a.case_id FROM case_additional_clients a WHERE a.client_id = :clientId))
        """, nativeQuery = true)
    List<Long> deletedCaseIdsOfClient(Long clientId);

    @Query(value = """
        SELECT COUNT(*) FROM cases c
        WHERE (c.deleted IS NULL OR c.deleted = 0)
        AND (c.client_id = :clientId
             OR c.id IN (SELECT a.case_id FROM case_additional_clients a WHERE a.client_id = :clientId))
        """, nativeQuery = true)
    long countLiveCasesOfClient(Long clientId);

    @Transactional
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "UPDATE cases SET case_no = NULL, cnr_no = NULL, deleted = 0 WHERE id IN (:ids)", nativeQuery = true)
    int releaseKeysAndUndelete(List<Long> ids);

    @Query("""
        SELECT c.fileSeq FROM Case c
        WHERE c.user.id = :userId AND c.fileSeq IS NOT NULL
        AND (c.status IS NULL OR c.status NOT IN ('Decided', 'Withdrawn'))
        """)
    List<Integer> openFileSeqs(Long userId);

    @Query("""
        SELECT MAX(c.fileSeq) FROM Case c
        WHERE c.user.id = :userId
        AND (c.status IS NULL OR c.status NOT IN ('Decided', 'Withdrawn'))
        """)
    Integer maxOpenFileSeq(Long userId);

    @Query("SELECT MAX(c.fileSeq) FROM Case c WHERE c.user.id = :userId")
    Integer maxFileSeq(Long userId);

    @Query("""
        SELECT c.fileSeq, c.title, c.caseNo FROM Case c
        WHERE c.user.id = :userId AND c.fileSeq IS NOT NULL AND c.status IN ('Decided', 'Withdrawn')
        ORDER BY c.updatedAt DESC
        """)
    List<Object[]> closedFileSeqs(Long userId);

    @Query("""
        SELECT COUNT(c) FROM Case c
        WHERE c.user.id = :userId AND c.fileSeq = :seq AND c.id <> :excludeId
        AND (c.status IS NULL OR c.status NOT IN ('Decided', 'Withdrawn'))
        """)
    long countOpenHolders(Long userId, Integer seq, Long excludeId);

    @Query("""
        SELECT c.fileSeq, c.id, c.title, c.caseNo FROM Case c
        WHERE c.user.id = :userId AND c.fileSeq IS NOT NULL
        AND (c.status IS NULL OR c.status NOT IN ('Decided', 'Withdrawn'))
        ORDER BY c.fileSeq ASC, c.id ASC
        """)
    List<Object[]> openFileHolders(Long userId);

    @Query("""
        SELECT c FROM Case c
        WHERE c.user.id = :userId AND c.fileSeq = :seq AND c.id <> :excludeId
        AND (c.status IS NULL OR c.status NOT IN ('Decided', 'Withdrawn'))
        """)
    List<Case> openHolders(Long userId, Integer seq, Long excludeId);

    @Query("SELECT c.status, COUNT(c) FROM Case c GROUP BY c.status")
    List<Object[]> countGroupedByStatus();

    @Query("SELECT c.caseNature, COUNT(c) FROM Case c GROUP BY c.caseNature")
    List<Object[]> countGroupedByType();

    @Query("SELECT c.courtPlace.court, COUNT(c) FROM Case c GROUP BY c.courtPlace.court")
    List<Object[]> countGroupedByCourt();

    @Query("SELECT c.createdAt FROM Case c WHERE c.createdAt >= :from")
    List<LocalDateTime> createdSince(LocalDateTime from);

    @Query(value = "SELECT COUNT(*) FROM cases WHERE court_id IN (:ids) AND (deleted IS NULL OR deleted = 0)", nativeQuery = true)
    long countActiveAtCourts(List<Long> ids);

    @Query(value = "SELECT COUNT(*) FROM cases WHERE court_id IN (:ids) AND deleted = 1", nativeQuery = true)
    long countDeletedAtCourts(List<Long> ids);

    long countByNextHearingBetween(LocalDate from, LocalDate to);

    @Query(value = """
        SELECT ct.court, ct.district, COUNT(*)
        FROM cases c JOIN courts ct ON ct.id = c.court_id
        WHERE c.user_id = :userId AND (c.deleted IS NULL OR c.deleted = 0)
        GROUP BY ct.court, ct.district
        """, nativeQuery = true)
    List<Object[]> countByCourtAndDistrict(Long userId);
}
