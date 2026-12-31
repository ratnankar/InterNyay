package com.internyay.dto;

import java.util.List;

public record WhatsAppSendResultDto(
        int sent,
        int failed,
        int noNumber,
        boolean dryRun,
        List<String> problems) {}
