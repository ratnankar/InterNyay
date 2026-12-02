package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record MediationRequest(
        Long caseId,
        @NotBlank @Size(max = 255) String title,
        String hearingDate,
        String hearingTime) {
}
