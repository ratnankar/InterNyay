package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "bail_roster_records")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class BailRosterEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String court;

    @Column(nullable = false)
    private String district;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String judicialOfficers;

    @Column(columnDefinition = "TEXT")
    private String judicialOfficerIds;

    @Column(columnDefinition = "TEXT")
    private String policeStationAgencies;

    private Long linkOneJudgeId;

    private Long linkTwoJudgeId;

    private LocalDate issuedOn;

    private LocalDate fromDate;
    private LocalDate tillDate;

    private Boolean furtherOrder;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
