package com.internyay.dto;

import jakarta.validation.constraints.Size;

public record MediationHearingRequest(
        String date,
        String time,
        @Size(max = 255) String mediatorName,
        @Size(max = 2000) String note) {
}
