package com.internyay.dto;

import lombok.Data;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

@Data
public class JudgeChangeRequest {

    private boolean vacant;

    private Long judgeId;

    private String name;

    private String photo;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate effectiveFrom;

    private String leavingPlan;

    private Long fromListingId;

    private Long replacementJudgeId;
}
