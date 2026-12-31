package com.internyay.dto;
import jakarta.validation.constraints.*;
import lombok.Data;
@Data
public class RegisterRequest {
    @NotBlank public String name;
    @Email(message = "Enter a valid email address") @NotBlank public String email;
    @NotBlank public String password;

    @NotBlank public String confirmPassword;

    @NotBlank(message = "Phone number is required")
    @Pattern(
            regexp = "^$|^(\\+91[\\s-]?|0)?[6-9]\\d{9}$",
            message = "Enter a valid 10-digit Indian mobile number (optionally with +91)"
    )
    public String phone;

    public String barNo;
    public String specialization;

    public String accountType;

    public String advocateCode;
}
