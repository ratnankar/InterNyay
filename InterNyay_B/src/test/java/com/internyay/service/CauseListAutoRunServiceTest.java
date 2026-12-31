package com.internyay.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CauseListAutoRunServiceTest {

    @Test
    void eveningCronRunsEveryHourFiveToElevenPm() {
        assertEquals(List.of(17, 18, 19, 20, 21, 22, 23), CauseListAutoRunService.hoursOf("0 0 17-23 * * *"));
    }

    @Test
    void switchedOffOrBrokenCronHasNoHours() {
        assertEquals(List.of(), CauseListAutoRunService.hoursOf("-"));
        assertEquals(List.of(), CauseListAutoRunService.hoursOf("not a cron"));
    }
}
