package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "cause_list_run_log")
@Getter @Setter @NoArgsConstructor
public class CauseListRunLog {

    public enum Origin { AUTO, MANUAL }

    public enum Status { RUNNING, SUCCESS, PARTIAL, NOTHING_TO_DO, FAILED, ABANDONED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private LocalDate hearingDate;

    @Enumerated(EnumType.STRING)
    private Origin origin;

    private String label;

    @Enumerated(EnumType.STRING)
    private Status status;

    private int highCourtChecked;

    private int districtRooms;
    private int districtDone;
    private int districtCaptcha;
    private int districtFailed;

    private int numbersSaved;

    private LocalDateTime startedAt = LocalDateTime.now();
    private LocalDateTime finishedAt;

    @Column(length = 500)
    private String summary;

    @Column(columnDefinition = "TEXT")
    private String details;
}
