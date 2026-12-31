package com.internyay.dto;

import lombok.*;

import java.time.LocalDate;
import java.util.Map;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor
public class HearingLimitsDto {
    private Integer defaultLimit;
    private Map<LocalDate, Integer> overrides;
}
