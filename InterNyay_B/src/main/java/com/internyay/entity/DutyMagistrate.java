package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "duty_magistrate_roster")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class DutyMagistrate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long judgeId;

    @Column(nullable = false)
    private String court;

    @Column(nullable = false)
    private String district;

    private String courtRoomNo;

    @Column(nullable = false)
    private String judgeName;

    private String designation;

    @Column(columnDefinition = "TEXT")
    private String workingDay;

    @Column(columnDefinition = "TEXT")
    private String holiday;

    private LocalDate issuedOn;

    private LocalDate fromDate;
    private LocalDate tillDate;

    private Boolean furtherOrder;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }

    public void applyJudge(Judge judge) {
        this.judgeId = judge.getId();
        this.judgeName = judge.getName();
        this.designation = judge.getDesignation();
        this.courtRoomNo = judge.getCourtRoomNo();
        this.court = judge.getCourt();
        this.district = judge.getDistrict();
    }
}
