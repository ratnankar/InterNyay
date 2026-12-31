package com.internyay.repository;

import com.internyay.entity.LoginLog;
import com.internyay.entity.LoginLog.EventType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.LocalDateTime;

public interface LoginLogRepository extends JpaRepository<LoginLog, Long>, JpaSpecificationExecutor<LoginLog> {

    long countByEventTypeAndCreatedAtAfter(EventType eventType, LocalDateTime after);
}
