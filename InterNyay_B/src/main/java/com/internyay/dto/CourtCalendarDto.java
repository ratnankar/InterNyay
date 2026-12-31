package com.internyay.dto;

import com.internyay.entity.CourtCalendar;
import lombok.*;

@Getter @Builder
public class CourtCalendarDto {

    private Long id;
    private Integer year;
    private String fileName;

    public static CourtCalendarDto from(CourtCalendar c) {
        return CourtCalendarDto.builder()
                .id(c.getId())
                .year(c.getYear())
                .fileName(c.getFileName())
                .build();
    }
}
