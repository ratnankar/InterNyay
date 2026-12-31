package com.internyay.dto;

import java.time.LocalDate;

public record NextHearingResponse(Long caseId, LocalDate nextHearing, HearingDto recorded) {}
