package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.Locale;

@Entity
@Table(name = "judge_profiles")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class JudgeProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "name_key", nullable = false)
    private String nameKey;

    @Column(columnDefinition = "LONGTEXT")
    private String photo;

    @Builder.Default
    @Column(name = "active", nullable = false, columnDefinition = "boolean default true")
    private boolean active = true;

    @Builder.Default
    @Column(name = "vacant", nullable = false, columnDefinition = "boolean default false")
    private boolean vacant = false;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static String keyOf(String name) {
        return name == null ? "" : name.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
        nameKey = keyOf(name);
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
        nameKey = keyOf(name);
    }
}
