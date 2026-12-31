package com.internyay.dto;
import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class ForgotPasswordRequest {
    @Email(message = "Enter a valid email address") @NotBlank public String email;

    public String accountType;
}
