package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "documents", indexes = {
        @Index(name = "idx_documents_user", columnList = "user_id"),
        @Index(name = "idx_documents_case", columnList = "case_id"),
        @Index(name = "idx_documents_client", columnList = "client_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DocumentMeta {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(length = 36)
    private String id;

    @Column(nullable = false, length = 512)
    private String name;

    @Column(length = 255)
    private String type;

    @Column(name = "file_name", length = 512)
    private String fileName;

    @Column(name = "mime_type", length = 255)
    private String mimeType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    @Column(name = "storage_key", nullable = false, length = 255)
    private String storageKey;

    @Column(name = "case_id")
    private Long caseId;

    @Column(name = "client_id")
    private Long clientId;

    @Column(name = "misc_application_id")
    private Long miscApplicationId;

    @Column(name = "misc_role", length = 20)
    private String miscRole;

    @Column(name = "mediation_id")
    private Long mediationId;

    @Column(name = "order_seq")
    private Integer orderSeq;

    @Column(name = "order_date")
    private LocalDate orderDate;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "uploaded_at")
    private LocalDateTime uploadedAt;

    @Column(length = 20)
    private String source;

    @Column(name = "page_count")
    private Integer pageCount;

    @Column(name = "client_upload_id", length = 64)
    private String clientUploadId;

    @Column(name = "ocr_status", length = 20)
    private String ocrStatus;

    @Column(name = "ocr_language", length = 20)
    private String ocrLanguage;

    @Column(name = "ocr_confidence")
    private Double ocrConfidence;
}
