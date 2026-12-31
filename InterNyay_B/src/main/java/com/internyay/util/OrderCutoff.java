package com.internyay.util;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;

public final class OrderCutoff {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final LocalTime CUTOFF = LocalTime.of(18, 0);

    private OrderCutoff() {}

    public static boolean passed(LocalDate hearingDate) {
        return hearingDate != null && !LocalDateTime.now(IST).isBefore(hearingDate.atTime(CUTOFF));
    }
}
