package com.internyay.dto;

import java.util.List;

public record ChatConversationDetailDto(Long id, String title, List<ChatHistoryItemDto> messages) {}
