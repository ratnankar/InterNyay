package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "legal_forms")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LegalForm {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Lob
    private String description;

    @Lob
    private String fieldConfig;

    private Boolean fillable;

    private Integer fieldCount;

    private Integer sortOrder;

    private String fileName;
    private String mimeType;
    private long sizeBytes;

    @Column(name = "storage_key", nullable = false, length = 255)
    private String storageKey;

    @Builder.Default
    @Column(updatable = false)
    private LocalDateTime uploadedAt = LocalDateTime.now();

    private LocalDateTime updatedAt;

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
