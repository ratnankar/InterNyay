package com.internyay.repository;

import com.internyay.entity.MiscApplication;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface MiscApplicationRepository extends JpaRepository<MiscApplication, Long> {

    void deleteByLegalCase_Id(Long caseId);

    List<MiscApplication> findByLegalCase_Id(Long caseId);

    @Query(value = """
        SELECT a FROM MiscApplication a
        JOIN FETCH a.legalCase c
        JOIN FETCH c.courtPlace
        LEFT JOIN FETCH c.client cl
        WHERE a.user.id = :userId
        AND (:status IS NULL OR a.status = :status)
        AND (:caseId IS NULL OR c.id = :caseId OR a.linkedCaseId = :caseId)
        AND (:outcome IS NULL OR a.disposalOutcome = :outcome)
        AND (:search IS NULL
             OR LOWER(a.applicationType) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.title) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.caseNo) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.cnrNo) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.fileNo) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(cl.name) LIKE LOWER(CONCAT('%', :search, '%')))
        """,
        countQuery = """
        SELECT COUNT(a) FROM MiscApplication a
        JOIN a.legalCase c
        JOIN c.courtPlace
        LEFT JOIN c.client cl
        WHERE a.user.id = :userId
        AND (:status IS NULL OR a.status = :status)
        AND (:caseId IS NULL OR c.id = :caseId OR a.linkedCaseId = :caseId)
        AND (:outcome IS NULL OR a.disposalOutcome = :outcome)
        AND (:search IS NULL
             OR LOWER(a.applicationType) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.title) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.caseNo) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.cnrNo) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.fileNo) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(cl.name) LIKE LOWER(CONCAT('%', :search, '%')))
        """)
    Page<MiscApplication> findByFilters(Long userId, String status, String outcome, Long caseId, String search, Pageable pageable);

    @Query("""
        SELECT a FROM MiscApplication a
        JOIN FETCH a.legalCase c
        JOIN FETCH c.courtPlace
        LEFT JOIN FETCH c.client cl
        WHERE a.user.id = :userId
        AND (cl.id = :clientId
             OR EXISTS (SELECT 1 FROM c.additionalClients ac WHERE ac.id = :clientId)
             OR EXISTS (SELECT 1 FROM Case lc LEFT JOIN lc.additionalClients lac
                        WHERE lc.id = a.linkedCaseId AND (lc.client.id = :clientId OR lac.id = :clientId)))
        ORDER BY a.createdAt DESC, a.id DESC
        """)
    List<MiscApplication> findForClient(Long userId, Long clientId);

    @Query("""
        SELECT a FROM MiscApplication a
        JOIN FETCH a.legalCase c
        JOIN FETCH c.courtPlace
        LEFT JOIN FETCH c.client
        WHERE a.user.id = :userId
        AND (a.id IN (SELECT h.miscApplicationId FROM MiscApplicationHearing h WHERE h.hearingDate = :date)
             OR (a.portalSynced = true
                 AND (c.nextHearing = :date
                      OR EXISTS (SELECT 1 FROM Hearing ch WHERE ch.legalCase.id = c.id AND ch.date = :date))))
        ORDER BY a.id
        """)
    List<MiscApplication> findOnDate(Long userId, java.time.LocalDate date);

    @Query("""
        SELECT a FROM MiscApplication a
        JOIN FETCH a.legalCase c
        JOIN FETCH c.courtPlace
        LEFT JOIN FETCH c.client
        WHERE a.id = :id
        """)
    java.util.Optional<MiscApplication> findWithCaseById(Long id);

    @Query("""
        SELECT DISTINCT a.legalCase.nextHearing, a.legalCase.id FROM MiscApplication a
        WHERE a.user.id = :userId AND a.portalSynced = true AND a.legalCase.nextHearing IS NOT NULL
        """)
    List<Object[]> portalNextHearings(Long userId);

    @Query("""
        SELECT DISTINCT h.date, a.legalCase.id FROM Hearing h, MiscApplication a
        WHERE h.legalCase.id = a.legalCase.id AND a.user.id = :userId AND a.portalSynced = true
        """)
    List<Object[]> portalHearingDates(Long userId);

    @Query("""
        SELECT a.status, a.disposalOutcome, COUNT(a) FROM MiscApplication a
        JOIN a.legalCase c
        JOIN c.courtPlace
        WHERE a.user.id = :userId
        GROUP BY a.status, a.disposalOutcome
        """)
    List<Object[]> countByStatus(Long userId);
}
