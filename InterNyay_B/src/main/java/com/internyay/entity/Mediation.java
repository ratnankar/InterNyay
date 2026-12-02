package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.NotFound;
import org.hibernate.annotations.NotFoundAction;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "mediations", indexes = {
        @Index(name = "idx_mediations_user_status", columnList = "user_id, status"),
        @Index(name = "idx_mediations_case", columnList = "case_id"),
        @Index(name = "idx_mediations_hearing", columnList = "hearing_date")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Mediation {

    public static final String PENDING = "Pending";
    public static final String DISPOSED_OFF = "Disposed Off";

    public static final String SETTLED = "Settled";
    public static final String FAILED = "Failed";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "case_id")
    @NotFound(action = NotFoundAction.IGNORE)
    private Case legalCase;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private String title;

    private LocalDate hearingDate;

    private LocalTime hearingTime;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = PENDING;

    @Column(length = 20)
    private String disposalOutcome;

    private LocalDate disposedOn;

    @Column(updatable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Builder.Default
    private LocalDateTime updatedAt = LocalDateTime.now();

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
