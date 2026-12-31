package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import java.util.List;

@Data
public class BailRosterRequest {

    @NotBlank(message = "Court is required")
    private String court;

    @NotBlank(message = "District is required")
    private String district;

    private List<Long> judicialOfficerIds;

    private Long linkOneJudgeId;
    private Long linkTwoJudgeId;

    private String policeStationAgencies;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate issuedOn;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate fromDate;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate tillDate;

    private boolean furtherOrder;
}
