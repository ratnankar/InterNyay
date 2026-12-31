package com.internyay.dto;

import lombok.Data;

import java.time.LocalDate;

@Data
public class NextHearingRequest {

    public LocalDate nextHearing;

    public LocalDate closingDate;

    public String notes;
    public String outcome;
}
