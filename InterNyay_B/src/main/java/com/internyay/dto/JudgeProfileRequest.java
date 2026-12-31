package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class JudgeProfileRequest {

    @NotBlank(message = "Name is required")
    private String name;

    private String photo;
}
