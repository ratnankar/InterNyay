package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String source;

    @Column(nullable = false)
    private String title;

    @Lob
    private String message;

    @Column(nullable = false)
    private LocalDate date = LocalDate.now();

    private String fileName;
    private String mimeType;
    private long sizeBytes;

    private String storageKey;

    private Boolean important = false;

    @Column(updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt;

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }

    public boolean isMarkedImportant() {
        return Boolean.TRUE.equals(important);
    }

    public boolean hasPdf() {
        return storageKey != null && !storageKey.isBlank();
    }
}
