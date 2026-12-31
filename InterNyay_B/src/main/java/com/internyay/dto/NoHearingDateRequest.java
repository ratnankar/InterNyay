package com.internyay.dto;

import lombok.*;

import java.time.LocalDate;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class NoHearingDateRequest {
    private LocalDate date;
    private String reason;
}
