package com.internyay.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public record CauseListScheduleDto(
        boolean enabled,
        List<Integer> hours,
        boolean captchaSolverAvailable,
        boolean running,
        OffsetDateTime nextRunAt,
        LocalDate nextRunFor,
        CauseListRunDto lastRun) {
}
