package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(name = "hearing_day_limits",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "limit_date"}))
@Getter @Setter @NoArgsConstructor
public class HearingDayLimit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "limit_date", nullable = false)
    private LocalDate limitDate;

    @Column(name = "max_hearings", nullable = false)
    private Integer maxHearings;

    public HearingDayLimit(Long userId, LocalDate limitDate, Integer maxHearings) {
        this.userId = userId;
        this.limitDate = limitDate;
        this.maxHearings = maxHearings;
    }
}
