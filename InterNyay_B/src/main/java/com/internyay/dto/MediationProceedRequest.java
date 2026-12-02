package com.internyay.dto;

import jakarta.validation.constraints.Size;

public record MediationProceedRequest(
        @Size(max = 255) String mediatorName,
        String nextDate,
        String nextTime,
        @Size(max = 2000) String note) {
}
