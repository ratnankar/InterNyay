package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class ConfirmEmailChangeRequest {

    @NotBlank
    @Pattern(regexp = "^\\d{6}$", message = "Enter the 6-digit code")
    public String otp;
}
