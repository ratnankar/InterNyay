package com.internyay.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

@Data
public class DutyMagistrateRequest {

    @NotNull(message = "Select the duty magistrate from the Judges List")
    private Long judgeId;

    private String workingDay;

    private String holiday;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate issuedOn;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate fromDate;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate tillDate;

    private boolean furtherOrder;
}
