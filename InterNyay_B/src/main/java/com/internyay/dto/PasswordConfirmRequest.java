package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class PasswordConfirmRequest {

    @NotBlank(message = "Password is required")
    private String password;
}
