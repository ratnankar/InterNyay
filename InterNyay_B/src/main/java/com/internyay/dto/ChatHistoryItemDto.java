package com.internyay.dto;

import java.time.LocalDateTime;

public record ChatHistoryItemDto(Long id, String role, String content, String action, LocalDateTime createdAt, Integer rating) {}
