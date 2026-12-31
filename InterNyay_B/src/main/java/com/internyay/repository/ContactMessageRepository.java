package com.internyay.repository;

import com.internyay.entity.ContactMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface ContactMessageRepository extends JpaRepository<ContactMessage, Long> {

    List<ContactMessage> findByAccountIdOrderByCreatedAtDesc(Long accountId);

    List<ContactMessage> findAllByOrderByCreatedAtDesc();

    List<ContactMessage> findByStatusOrderByCreatedAtDesc(String status);

    long countByAccountIdAndUserUnreadTrue(Long accountId);

    long countByAccountIdIsNullAndEmailAndCreatedAtAfter(String email, LocalDateTime since);

    long countByAccountIdAndCreatedAtAfter(Long accountId, LocalDateTime since);
}
