package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record MediationEditRequest(
        Long caseId,
        @NotBlank @Size(max = 255) String title) {
}
