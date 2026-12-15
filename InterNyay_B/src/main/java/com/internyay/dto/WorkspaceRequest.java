package com.internyay.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// One workspace saved from the app
public record WorkspaceRequest(
        @Size(max = 120) String name,
        Long caseId,
        @Size(max = 500) String caseTitle,
        @NotNull Long createdAt,
        @NotNull Long updatedAt) {
}
