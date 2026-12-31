package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;

public record CnrAnswer(@NotBlank String captcha) {
}
