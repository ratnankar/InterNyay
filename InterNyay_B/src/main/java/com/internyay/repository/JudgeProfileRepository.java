package com.internyay.repository;

import com.internyay.entity.JudgeProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface JudgeProfileRepository extends JpaRepository<JudgeProfile, Long> {

    List<JudgeProfile> findByActiveTrueAndVacantFalseOrderByNameAsc();

    Optional<JudgeProfile> findFirstByVacantTrue();

    List<JudgeProfile> findByNameKey(String nameKey);
}
