package com.internyay.repository;

import com.internyay.entity.Hearing;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface HearingRepository extends JpaRepository<Hearing, Long> {

    void deleteByUser_Id(Long userId);

    void deleteByLegalCase_Id(Long caseId);

    @Query("""
        SELECT h FROM Hearing h
        WHERE h.user.id = :userId
        AND (:caseId IS NULL OR h.legalCase.id = :caseId)
        AND (:from IS NULL OR h.date >= :from)
        AND (:to IS NULL OR h.date <= :to)
        """)
    Page<Hearing> findByFilters(Long userId, Long caseId,
                                LocalDate from, LocalDate to, Pageable pageable);

    List<Hearing> findByLegalCase_IdAndUser_IdOrderByDateDesc(Long caseId, Long userId);

    @Query("""
        SELECT h FROM Hearing h JOIN FETCH h.legalCase
        WHERE h.user.id = :userId AND h.date = :date
        """)
    List<Hearing> findWithCaseByUserAndDate(Long userId, LocalDate date);

    @Query("""
        SELECT h FROM Hearing h
        JOIN FETCH h.legalCase c
        JOIN FETCH c.courtPlace
        WHERE h.date = :date
        """)
    List<Hearing> findAllWithCaseByDate(LocalDate date);

    @Transactional
    @Modifying
    @Query(value = "UPDATE hearings SET listing_no = :causeListNo WHERE `date` = :date AND case_id IN (:caseIds)",
            nativeQuery = true)
    int saveCauseListNo(Integer causeListNo, LocalDate date, List<Long> caseIds);

    @Query("""
        SELECT h FROM Hearing h
        JOIN FETCH h.legalCase c
        JOIN FETCH c.courtPlace
        WHERE h.id = :id
        """)
    Optional<Hearing> findWithCaseById(Long id);

    @Query("""
        SELECT h FROM Hearing h
        WHERE h.legalCase.id = :caseId AND h.user.id = :userId AND h.orderDocId IS NOT NULL
        ORDER BY h.date ASC, h.id ASC
        """)
    List<Hearing> findWithOrdersInDateOrder(Long caseId, Long userId);

    Optional<Hearing> findByLegalCase_IdAndUser_IdAndDate(Long caseId, Long userId, LocalDate date);

    @Transactional
    @Modifying
    @Query("UPDATE Hearing h SET h.orderDocId = null, h.orderDocName = null, h.orderSeq = null WHERE h.orderDocId = :docId")
    int clearOrderDoc(String docId);
}
