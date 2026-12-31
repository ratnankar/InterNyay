package com.internyay.repository;

import com.internyay.entity.BailRosterJudge;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BailRosterJudgeRepository extends JpaRepository<BailRosterJudge, Long> {

    void deleteByRosterId(Long rosterId);
}
