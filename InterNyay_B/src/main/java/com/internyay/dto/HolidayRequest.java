package com.internyay.dto;

import lombok.*;

import java.time.LocalDate;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class HolidayRequest {
    private LocalDate date;
    private String label;
    private String description;
    private String courtType;
}
