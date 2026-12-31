package com.internyay.dto;

import com.internyay.entity.ContactAttachment;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class ContactAttachmentDto {

    public Long id;
    public String fileName;
    public String mimeType;
    public Long sizeBytes;

    public static ContactAttachmentDto from(ContactAttachment a) {
        return ContactAttachmentDto.builder()
                .id(a.getId())
                .fileName(a.getFileName())
                .mimeType(a.getMimeType())
                .sizeBytes(a.getSizeBytes())
                .build();
    }
}
