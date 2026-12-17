package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.util.Map;

public record CaseSearchQuery(
        @NotBlank String type,
        @NotNull @Pattern(regexp = "\\d{1,3}") String state,
        @NotNull @Pattern(regexp = "\\d{1,4}") String district,
        @NotNull @Pattern(regexp = "[0-9A-Za-z@,]{1,200}") String complex,
        @Pattern(regexp = "\\d{0,6}") String establishment,
        Map<String, String> fields) {
}
