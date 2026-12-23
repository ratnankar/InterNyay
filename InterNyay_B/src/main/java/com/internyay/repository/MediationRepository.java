package com.internyay.repository;

import com.internyay.entity.Mediation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface MediationRepository extends JpaRepository<Mediation, Long> {

    @Query(value = """
        SELECT m FROM Mediation m
        LEFT JOIN FETCH m.legalCase c
        LEFT JOIN FETCH c.courtPlace
        LEFT JOIN FETCH c.client cl
        WHERE m.user.id = :userId
        AND (:status IS NULL OR m.status = :status)
        AND (:outcome IS NULL OR m.disposalOutcome = :outcome)
        AND (:search IS NULL
             OR LOWER(m.title) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.title) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.caseNo) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(cl.name) LIKE LOWER(CONCAT('%', :search, '%'))
             OR EXISTS (SELECT 1 FROM MediationHearing h WHERE h.mediationId = m.id
                        AND LOWER(h.mediatorName) LIKE LOWER(CONCAT('%', :search, '%'))))
        """,
        countQuery = """
        SELECT COUNT(m) FROM Mediation m
        LEFT JOIN m.legalCase c
        LEFT JOIN c.client cl
        WHERE m.user.id = :userId
        AND (:status IS NULL OR m.status = :status)
        AND (:outcome IS NULL OR m.disposalOutcome = :outcome)
        AND (:search IS NULL
             OR LOWER(m.title) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.title) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(c.caseNo) LIKE LOWER(CONCAT('%', :search, '%'))
             OR LOWER(cl.name) LIKE LOWER(CONCAT('%', :search, '%'))
             OR EXISTS (SELECT 1 FROM MediationHearing h WHERE h.mediationId = m.id
                        AND LOWER(h.mediatorName) LIKE LOWER(CONCAT('%', :search, '%'))))
        """)
    Page<Mediation> findByFilters(Long userId, String status, String outcome, String search, Pageable pageable);

    @Query("""
        SELECT m FROM Mediation m
        LEFT JOIN FETCH m.legalCase c
        LEFT JOIN FETCH c.courtPlace
        LEFT JOIN FETCH c.client
        WHERE m.id = :id
        """)
    Optional<Mediation> findWithCaseById(Long id);

    @Query("""
        SELECT m FROM Mediation m
        LEFT JOIN FETCH m.legalCase c
        LEFT JOIN FETCH c.courtPlace
        LEFT JOIN FETCH c.client
        WHERE m.user.id = :userId
        AND EXISTS (SELECT 1 FROM MediationHearing h WHERE h.mediationId = m.id AND h.hearingDate = :date)
        ORDER BY m.id
        """)
    List<Mediation> findOnDate(Long userId, java.time.LocalDate date);

    @Query("""
        SELECT m.status, m.disposalOutcome, COUNT(m) FROM Mediation m
        WHERE m.user.id = :userId
        GROUP BY m.status, m.disposalOutcome
        """)
    List<Object[]> countByStatus(Long userId);
}
