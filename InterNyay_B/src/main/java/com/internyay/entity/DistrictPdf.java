package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "district_pdfs",
        uniqueConstraints = @UniqueConstraint(columnNames = {"section", "district"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class DistrictPdf {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private RosterSection section;

    @Column(nullable = false)
    private String court;

    @Column(nullable = false)
    private String district;

    private String pdfFileName;
    private Long pdfSizeBytes;
    private String pdfStorageKey;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
