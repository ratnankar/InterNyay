package com.internyay.dto;

import java.time.LocalDateTime;

public record ChatConversationDto(Long id, String title, LocalDateTime createdAt, LocalDateTime updatedAt) {}
