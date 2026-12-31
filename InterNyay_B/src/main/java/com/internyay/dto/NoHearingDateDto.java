package com.internyay.dto;

import java.time.LocalDate;

public record NoHearingDateDto(LocalDate date, String reason) {
}
