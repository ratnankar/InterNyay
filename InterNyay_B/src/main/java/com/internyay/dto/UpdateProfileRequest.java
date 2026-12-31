package com.internyay.dto;

import jakarta.validation.constraints.Pattern;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class UpdateProfileRequest {
    private String name;

    @Pattern(
            regexp = "^$|^(\\+91[\\s-]?|0)?[6-9]\\d{9}$",
            message = "Enter a valid 10-digit Indian mobile number (optionally with +91)"
    )
    private String phone;

    private String barNo;
    private String specialization;
    private String chamber;
    private String profilePicture;

    private String upiId;
    private String qrImage;

    private String password;

    private String oldPassword;
}
