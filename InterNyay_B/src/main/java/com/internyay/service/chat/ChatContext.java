package com.internyay.service.chat;

import java.util.List;

public record ChatContext(Long userId, Long accountId, String accountName, boolean associate, boolean feesHidden,
                          List<String> courts) {

    public ChatContext {
        courts = courts == null ? List.of() : List.copyOf(courts);
    }
}
