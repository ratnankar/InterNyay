package com.internyay.repository;

import com.internyay.entity.ContactAttachment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ContactAttachmentRepository extends JpaRepository<ContactAttachment, Long> {

    List<ContactAttachment> findByMessageIdInOrderByIdAsc(Collection<Long> messageIds);

    List<ContactAttachment> findByMessageId(Long messageId);
}
