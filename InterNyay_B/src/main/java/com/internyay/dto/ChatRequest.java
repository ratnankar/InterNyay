package com.internyay.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ChatRequest(@NotEmpty @Size(max = 60) List<Message> messages, Long conversationId) {

    public record Message(String role, String content) {}
}
