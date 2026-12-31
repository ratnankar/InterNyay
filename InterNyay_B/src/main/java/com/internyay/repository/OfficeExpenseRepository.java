package com.internyay.repository;

import com.internyay.entity.OfficeExpense;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OfficeExpenseRepository extends JpaRepository<OfficeExpense, Long> {

    @EntityGraph(attributePaths = {"user", "submittedBy"})
    List<OfficeExpense> findByUser_IdOrderByCreatedAtDesc(Long userId);

    @EntityGraph(attributePaths = {"user", "submittedBy"})
    List<OfficeExpense> findByUser_IdAndSubmittedBy_IdOrderByCreatedAtDesc(Long userId, Long submittedById);

    @EntityGraph(attributePaths = {"user", "submittedBy"})
    java.util.Optional<OfficeExpense> findWithPeopleById(Long id);

    void deleteByUser_Id(Long userId);
}
