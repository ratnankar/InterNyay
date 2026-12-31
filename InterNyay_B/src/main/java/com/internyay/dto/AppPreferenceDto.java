package com.internyay.dto;

import com.fasterxml.jackson.databind.JsonNode;

public record AppPreferenceDto(JsonNode data, long updatedAt) {
}
