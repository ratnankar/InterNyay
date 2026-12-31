package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class SetPasswordRequest {

    @NotBlank(message = "Password is required")
    public String password;

    @NotBlank(message = "Confirm your password")
    public String confirmPassword;
}
