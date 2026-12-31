package com.internyay.repository;

import com.internyay.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailAndRole(String email, String role);
    boolean existsByEmailAndRole(String email, String role);
    boolean existsByRole(String role);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.id = :id")
    Optional<User> findByIdForUpdate(Long id);

    Optional<User> findByAdvocateCode(String advocateCode);
    boolean existsByAdvocateCode(String advocateCode);

    List<User> findByAdvocate_IdOrderByCreatedAtDesc(Long advocateId);

    long countByAdvocate_Id(Long advocateId);

    long countByCorporate_Id(Long corporateId);

    List<User> findByCorporate_IdOrderByNameAsc(Long corporateId);

    @Query("SELECT u FROM User u WHERE u.role = 'ADVOCATE' AND (UPPER(u.planCode) = :code "
            + "OR (:isFree = true AND (u.planCode IS NULL OR u.planCode = '')))")
    List<User> findAdvocatesOnPlan(String code, boolean isFree);

    @Query("SELECT COUNT(u) FROM User u WHERE u.role = 'ADVOCATE' AND (UPPER(u.planCode) = :code "
            + "OR (:isFree = true AND (u.planCode IS NULL OR u.planCode = '')))")
    long countAdvocatesOnPlan(String code, boolean isFree);

    List<User> findByPlanCodeIgnoreCase(String planCode);
}
