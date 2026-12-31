package com.internyay.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotNull;

public record AppPreferenceRequest(@NotNull JsonNode data, @NotNull Long updatedAt) {
}
