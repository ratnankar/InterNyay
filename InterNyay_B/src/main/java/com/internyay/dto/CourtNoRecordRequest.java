package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

@Data
public class CourtNoRecordRequest {

    @NotBlank(message = "Court number is required")
    private String courtRoomNo;

    @NotNull(message = "From date is required")
    private LocalDate fromDate;

    private LocalDate tillDate;

    private String building;

    private String floor;

    private String court;

    private String district;
}
