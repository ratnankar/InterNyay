package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "judge_court_no_records",
       indexes = @Index(name = "idx_court_no_record_judge", columnList = "judge_id"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class JudgeCourtNoRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "judge_id", nullable = false)
    private Long judgeId;

    @Column(nullable = false)
    private String courtRoomNo;

    @Column(nullable = false)
    private LocalDate fromDate;

    private LocalDate tillDate;

    private String building;

    private String floor;

    private String court;

    private String district;

    private String judgeName;

    @Column(name = "profile_id")
    private Long profileId;
}
