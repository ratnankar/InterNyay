package com.internyay.dto;

import java.time.LocalDate;

public record CourtNoLogDto(Long id, Long judgeId, String judgeName, String designation,
                            String court, String district, String building, String floor,
                            String courtRoomNo, LocalDate fromDate, LocalDate tillDate, boolean current) {
}
