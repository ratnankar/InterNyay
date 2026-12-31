package com.internyay.dto;

import com.internyay.entity.Notification;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;

@Getter @Builder
public class NotificationDto {

    private Long id;
    private String source;
    private String title;
    private String message;
    private LocalDate date;
    private boolean hasPdf;
    private String fileName;
    private boolean important;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    public static NotificationDto from(Notification n) {
        return NotificationDto.builder()
                .id(n.getId())
                .source(n.getSource())
                .title(n.getTitle())
                .message(n.getMessage())
                .date(n.getDate())
                .hasPdf(n.hasPdf())
                .fileName(n.getFileName())
                .important(n.isMarkedImportant())
                .createdAt(withOffset(n.getCreatedAt()))
                .updatedAt(withOffset(n.getUpdatedAt()))
                .build();
    }

    private static OffsetDateTime withOffset(LocalDateTime t) {
        return t == null ? null : t.atZone(ZoneId.systemDefault()).toOffsetDateTime();
    }
}
