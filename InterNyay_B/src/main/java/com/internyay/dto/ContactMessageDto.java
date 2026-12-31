package com.internyay.dto;

import com.internyay.entity.ContactAttachment;
import com.internyay.entity.ContactMessage;
import com.internyay.entity.ContactReply;
import lombok.*;

import java.time.LocalDateTime;
import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class ContactMessageDto {

    public Long id;
    public Long accountId;
    public String role;
    public String name;
    public String email;
    public String phone;
    public String category;
    public String subject;
    public String message;
    public String status;
    public LocalDateTime createdAt;

    public List<ContactReplyDto> replies;

    public List<ContactAttachmentDto> attachments;

    public Boolean unreadReply;

    public static ContactMessageDto from(ContactMessage m, List<ContactReply> replies) {
        return from(m, replies, List.of());
    }

    public static ContactMessageDto from(ContactMessage m, List<ContactReply> replies, List<ContactAttachment> files) {
        return ContactMessageDto.builder()
                .id(m.getId())
                .accountId(m.getAccountId())
                .role(m.getRole())
                .name(m.getName())
                .email(m.getEmail())
                .phone(m.getPhone())
                .category(m.getCategory())
                .subject(m.getSubject())
                .message(m.getMessage())
                .status(m.getStatus())
                .createdAt(m.getCreatedAt())
                .replies(replies.stream().map(ContactReplyDto::from).toList())
                .attachments(files.stream().map(ContactAttachmentDto::from).toList())
                .unreadReply(Boolean.TRUE.equals(m.getUserUnread()))
                .build();
    }
}
