package com.internyay.dto;

import com.internyay.entity.DocumentMeta;
import lombok.*;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DocumentDto {

    public String id;
    public Long caseId;
    public Long clientId;
    public Long userId;
    public Long miscApplicationId;
    public String miscRole;
    public Long mediationId;
    public String miscApplicationName;
    public String name;
    public String type;
    public String fileName;
    public String size;
    public long sizeBytes;
    public String mimeType;
    public String date;

    public Integer orderSeq;

    public String orderDate;

    public String source;
    public Integer pageCount;
    public String ocrStatus;
    public String ocrLanguage;
    public Double ocrConfidence;
    public String uploadedAt;

    public static DocumentDto from(DocumentMeta d) {
        return DocumentDto.builder()
                .id(d.getId())
                .caseId(d.getCaseId())
                .clientId(d.getClientId())
                .userId(d.getUserId())
                .miscApplicationId(d.getMiscApplicationId())
                .miscRole(d.getMiscRole())
                .mediationId(d.getMediationId())
                .name(d.getName())
                .type(d.getType())
                .fileName(d.getFileName())
                .size(formatSize(d.getSizeBytes()))
                .sizeBytes(d.getSizeBytes())
                .mimeType(d.getMimeType())
                .orderSeq(d.getOrderSeq())
                .orderDate(d.getOrderDate() != null ? d.getOrderDate().toString() : null)
                .source(d.getSource())
                .pageCount(d.getPageCount())
                .ocrStatus(d.getOcrStatus())
                .ocrLanguage(d.getOcrLanguage())
                .ocrConfidence(d.getOcrConfidence())
                .uploadedAt(d.getUploadedAt() != null ? d.getUploadedAt().toString() : null)
                .date(d.getUploadedAt() != null
                        ? d.getUploadedAt().toLocalDate().toString()
                        : null)
                .build();
    }

    public static String formatSize(long bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format("%.1f KB", bytes / 1024.0);
        return String.format("%.1f MB", bytes / (1024.0 * 1024));
    }
}
