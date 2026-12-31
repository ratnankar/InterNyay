package com.internyay.repository;

import com.internyay.entity.WhatsAppMessageLog;
import com.internyay.entity.WhatsAppMessageLog.Kind;
import com.internyay.entity.WhatsAppMessageLog.Origin;
import com.internyay.entity.WhatsAppMessageLog.Status;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Optional;

public interface WhatsAppMessageLogRepository extends JpaRepository<WhatsAppMessageLog, Long> {

    boolean existsByCaseIdAndClientIdAndKindAndOriginAndHearingDateAndStatusIn(
            Long caseId, Long clientId, Kind kind, Origin origin,
            LocalDate hearingDate, Collection<Status> statuses);

    long countByUserIdAndOriginAndStatusAndCreatedAtAfter(
            Long userId, Origin origin, Status status, LocalDateTime after);

    Optional<WhatsAppMessageLog> findFirstByWaMessageId(String waMessageId);

    void deleteByUserId(Long userId);
}
