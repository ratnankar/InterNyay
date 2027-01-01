package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CourtRequest {

    @NotBlank(message = "Court is required")
    private String court;

    private String district;
    private String building;
    private String floor;
    private String courtNo;

    private boolean highCourt;
    private String state;
}
