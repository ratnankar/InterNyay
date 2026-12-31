package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class ContactStatusRequest {
    @NotBlank(message = "Status is required")
    public String status;
}
