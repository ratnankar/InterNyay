package com.internyay.dto;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class GoogleLoginRequest {

    @NotBlank(message = "Google sign-in token is missing")
    public String idToken;

    public String accountType;
}
