package com.internyay.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotNull;

public record EcourtsImportRequest(@NotNull JsonNode items, @NotNull Long updatedAt) {
}
