package com.internyay.entity;

public enum AttendanceStatus {
    PRESENT,
    HALF_DAY,
    LEAVE,
    ABSENT;

    public static AttendanceStatus parse(String raw) {
        try {
            return valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new IllegalArgumentException("Attendance status must be PRESENT, HALF_DAY, LEAVE or ABSENT");
        }
    }
}
