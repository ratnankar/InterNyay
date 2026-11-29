package com.internyay.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class AttendanceEntryRequest {

    @NotNull(message = "Associate is required")
    private Long associateId;

    private String status;

    @Size(max = 255, message = "Note can be at most 255 characters")
    private String note;
}
