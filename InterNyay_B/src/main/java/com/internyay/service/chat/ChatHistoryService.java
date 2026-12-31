package com.internyay.service.chat;

import com.internyay.dto.ChatConversationDetailDto;
import com.internyay.dto.ChatConversationDto;
import com.internyay.dto.ChatHistoryAppendRequest;
import com.internyay.dto.ChatHistoryItemDto;
import com.internyay.entity.ChatConversation;
import com.internyay.entity.ChatMessage;
import com.internyay.entity.ChatFeedback;
import com.internyay.repository.ChatConversationRepository;
import com.internyay.repository.ChatFeedbackRepository;
import com.internyay.repository.ChatMessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class ChatHistoryService {

    static final int MAX_CHARS = 8000;
    static final int TITLE_CHARS = 60;
    private static final Set<String> ACTIONS = Set.of("contact");

    public record Saved(Long conversationId, Long messageId) {}

    private final ChatMessageRepository messageRepo;
    private final ChatConversationRepository conversationRepo;
    private final ChatFeedbackRepository feedbackRepo;

    @Transactional(readOnly = true)
    public List<ChatConversationDto> list(Long accountId) {
        return conversationRepo.findByAccountIdOrderByUpdatedAtDescIdDesc(accountId).stream()
                .map(c -> new ChatConversationDto(c.getId(), c.getTitle(), c.getCreatedAt(), c.getUpdatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public ChatConversationDetailDto get(Long accountId, Long conversationId) {
        ChatConversation c = conversationRepo.findByIdAndAccountId(conversationId, accountId)
                .orElseThrow(() -> new NoSuchElementException("Chat not found"));
        List<ChatMessage> messages = messageRepo.findByConversationIdOrderByIdAsc(c.getId());
        Map<Long, Integer> ratings = new HashMap<>();
        if (!messages.isEmpty()) {
            for (ChatFeedback f : feedbackRepo.findByAccountIdAndMessageIdIn(accountId, messages.stream().map(ChatMessage::getId).toList())) {
                ratings.put(f.getMessageId(), f.getRating());
            }
        }
        List<ChatHistoryItemDto> items = messages.stream()
                .map(m -> new ChatHistoryItemDto(m.getId(), m.getRole(), m.getContent(), m.getAction(), m.getCreatedAt(), ratings.get(m.getId())))
                .toList();
        return new ChatConversationDetailDto(c.getId(), c.getTitle(), items);
    }

    @Transactional
    public Long append(Long accountId, Long conversationId, List<ChatHistoryAppendRequest.Item> items) {
        return appendAll(accountId, conversationId, items).conversationId();
    }

    @Transactional
    public Saved appendAll(Long accountId, Long conversationId, List<ChatHistoryAppendRequest.Item> items) {
        List<ChatHistoryAppendRequest.Item> valid = new ArrayList<>();
        for (ChatHistoryAppendRequest.Item item : items) {
            if (item == null || item.content() == null || item.content().isBlank()) continue;
            String role = item.role() == null ? "" : item.role().toLowerCase();
            if (!ChatMessage.USER.equals(role) && !ChatMessage.ASSISTANT.equals(role)) {
                throw new IllegalArgumentException("Unknown message type");
            }
            valid.add(item);
        }
        if (valid.isEmpty()) return new Saved(conversationId, null);

        ChatConversation chat = conversationId == null ? null
                : conversationRepo.findByIdAndAccountId(conversationId, accountId).orElse(null);
        if (chat == null) {
            chat = conversationRepo.save(ChatConversation.builder().accountId(accountId).title(titleFor(valid)).build());
        }

        Long lastMessageId = null;
        for (ChatHistoryAppendRequest.Item item : valid) {
            String role = item.role().toLowerCase();
            String text = item.content().length() > MAX_CHARS ? item.content().substring(0, MAX_CHARS) : item.content();
            String action = ChatMessage.ASSISTANT.equals(role) && item.action() != null && ACTIONS.contains(item.action()) ? item.action() : null;
            lastMessageId = messageRepo.save(ChatMessage.builder().accountId(accountId).conversationId(chat.getId()).role(role).content(text).action(action).build()).getId();
        }
        chat.setUpdatedAt(LocalDateTime.now());
        conversationRepo.save(chat);
        return new Saved(chat.getId(), lastMessageId);
    }

    @Transactional
    public Saved appendExchange(Long accountId, Long conversationId, String question, String reply, String action) {
        return appendAll(accountId, conversationId, List.of(
                new ChatHistoryAppendRequest.Item(ChatMessage.USER, question, null),
                new ChatHistoryAppendRequest.Item(ChatMessage.ASSISTANT, reply, action)));
    }

    @Transactional
    public void delete(Long accountId, Long conversationId) {
        ChatConversation c = conversationRepo.findByIdAndAccountId(conversationId, accountId)
                .orElseThrow(() -> new NoSuchElementException("Chat not found"));
        conversationRepo.delete(c);
    }

    @Transactional
    public void clearAll(Long accountId) {
        conversationRepo.deleteByAccountId(accountId);
    }

    private static String titleFor(List<ChatHistoryAppendRequest.Item> items) {
        for (ChatHistoryAppendRequest.Item item : items) {
            if (ChatMessage.USER.equalsIgnoreCase(item.role())) {
                String one = item.content().trim().replaceAll("\\s+", " ");
                return one.length() > TITLE_CHARS ? one.substring(0, TITLE_CHARS - 1).trim() + "…" : one;
            }
        }
        return "New chat";
    }
}
