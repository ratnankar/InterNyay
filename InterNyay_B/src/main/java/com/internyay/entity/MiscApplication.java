package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "misc_applications", indexes = {
        @Index(name = "idx_misc_apps_user_status", columnList = "user_id, status"),
        @Index(name = "idx_misc_apps_case", columnList = "case_id"),
        @Index(name = "idx_misc_apps_hearing", columnList = "hearing_date")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MiscApplication {

    public static final String PENDING = "Pending";
    public static final String DISPOSED_OFF = "Disposed Off";

    public static final String ALLOWED = "Allowed";
    public static final String DISALLOWED = "Disallowed";
    public static final String WITHDRAWN = "Withdrawn";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "case_id", nullable = false)
    private Case legalCase;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "application_type", nullable = false)
    private String applicationType;

    @Column(name = "case_created_here", nullable = false)
    @Builder.Default
    private boolean caseCreatedHere = false;

    @Column(name = "linked_case_id")
    private Long linkedCaseId;

    @Column(name = "portal_synced", nullable = false)
    @Builder.Default
    private boolean portalSynced = false;

    private LocalDate filingDate;

    private LocalDate hearingDate;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = PENDING;

    private LocalDate disposedOn;

    @Column(length = 20)
    private String disposalOutcome;

    @Column(updatable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Builder.Default
    private LocalDateTime updatedAt = LocalDateTime.now();

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
