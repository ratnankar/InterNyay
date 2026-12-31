package com.internyay.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ChatHistoryAppendRequest(@NotEmpty @Size(max = 4) List<Item> messages, Long conversationId) {

    public record Item(String role, String content, String action) {}
}
