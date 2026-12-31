package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "hearings", indexes = {
        @Index(name = "idx_hearings_case_date", columnList = "case_id, date"),
        @Index(name = "idx_hearings_user_date", columnList = "user_id, date")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Hearing {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDate date;

    private String time;

    @Column(columnDefinition = "TEXT")
    private String notes;

    private String outcome;

    private String orderDocId;

    private String orderDocName;

    private Integer orderSeq;

    private Boolean noOrderOnRecord;

    private String ecourtsOrderFile;

    @Column(name = "listing_no")
    private Integer causeListNo;

    private String judgeName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "case_id", nullable = false)
    private Case legalCase;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt = LocalDateTime.now();

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
