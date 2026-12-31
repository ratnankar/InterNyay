package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PlanMigrateRequest {
    @NotBlank
    private String fromCode;

    @NotBlank
    private String toCode;

    private Boolean dryRun;
}
