package com.internyay.dto;

import com.fasterxml.jackson.databind.JsonNode;

public record EcourtsImportDto(JsonNode items, long updatedAt) {
}
