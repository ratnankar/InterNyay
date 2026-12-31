package com.internyay.repository;

import com.internyay.entity.ChatConversation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ChatConversationRepository extends JpaRepository<ChatConversation, Long> {

    List<ChatConversation> findByAccountIdOrderByUpdatedAtDescIdDesc(Long accountId);

    Optional<ChatConversation> findByIdAndAccountId(Long id, Long accountId);

    void deleteByAccountId(Long accountId);
}
