package com.internyay.dto;

public record WhatsAppStatusDto(
        boolean configured,
        boolean dryRun,
        long failedLast24h) {}
