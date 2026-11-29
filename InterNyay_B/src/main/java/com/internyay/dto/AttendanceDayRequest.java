package com.internyay.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

@Data
public class AttendanceDayRequest {

    @NotNull(message = "Date is required")
    private LocalDate date;

    @NotNull(message = "Attendance entries are required")
    @Size(max = 500, message = "Too many entries in one request")
    private List<@Valid AttendanceEntryRequest> entries;
}
