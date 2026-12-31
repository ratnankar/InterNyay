package com.internyay.repository;

import com.internyay.entity.ContactReply;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ContactReplyRepository extends JpaRepository<ContactReply, Long> {

    List<ContactReply> findByMessageIdInOrderByCreatedAtAsc(Collection<Long> messageIds);

    void deleteByMessageId(Long messageId);
}
