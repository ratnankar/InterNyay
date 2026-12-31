package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "bail_roster_judges",
        uniqueConstraints = @UniqueConstraint(name = "uk_bail_roster_judge", columnNames = {"roster_id", "judge_id"}),
        indexes = @Index(name = "idx_bail_roster_judges_judge", columnList = "judge_id"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class BailRosterJudge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "roster_id", nullable = false)
    private Long rosterId;

    @Column(name = "judge_id", nullable = false)
    private Long judgeId;
}
