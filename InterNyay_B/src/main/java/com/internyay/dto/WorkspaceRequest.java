package com.internyay.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record WorkspaceRequest(
        @Size(max = 120) String name,
        Long caseId,
        @Size(max = 500) String caseTitle,
        @NotNull Long createdAt,
        @NotNull Long updatedAt) {
}
