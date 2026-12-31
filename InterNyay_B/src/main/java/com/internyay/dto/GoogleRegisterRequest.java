package com.internyay.dto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class GoogleRegisterRequest {

    @NotBlank(message = "Google sign-in token is missing")
    public String idToken;

    public String accountType;

    public String advocateCode;

    @Pattern(
            regexp = "^$|^(\\+91[\\s-]?|0)?[6-9]\\d{9}$",
            message = "Enter a valid 10-digit Indian mobile number (optionally with +91)"
    )
    public String phone;

    public String barNo;
    public String specialization;
}
