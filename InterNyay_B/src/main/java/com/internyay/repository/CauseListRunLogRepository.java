package com.internyay.repository;

import com.internyay.entity.CauseListRunLog;
import com.internyay.entity.CauseListRunLog.Status;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface CauseListRunLogRepository extends JpaRepository<CauseListRunLog, Long> {

    List<CauseListRunLog> findAllByOrderByStartedAtDesc(Pageable page);

    Optional<CauseListRunLog> findFirstByStatusNotOrderByStartedAtDesc(Status status);

    List<CauseListRunLog> findByStatusAndStartedAtBefore(Status status, LocalDateTime before);

    List<CauseListRunLog> findByStatus(Status status);
}
