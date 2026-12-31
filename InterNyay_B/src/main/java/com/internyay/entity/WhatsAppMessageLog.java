package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "whatsapp_message_log")
@Getter @Setter @NoArgsConstructor
public class WhatsAppMessageLog {

    public enum Kind   { HEARING_REMINDER, PAYMENT_DUE }
    public enum Origin { AUTO, MANUAL }

    public enum Status { SENT, DRY_RUN, FAILED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long userId;
    private Long caseId;
    private Long clientId;

    private String phone;

    @Enumerated(EnumType.STRING)
    private Kind kind;

    @Enumerated(EnumType.STRING)
    private Origin origin;

    @Enumerated(EnumType.STRING)
    private Status status;

    private LocalDate hearingDate;

    @Column(length = 500)
    private String error;

    @Column(length = 128)
    private String waMessageId;

    @Column(length = 16)
    private String deliveryStatus;

    private LocalDateTime deliveryUpdatedAt;

    private LocalDateTime createdAt = LocalDateTime.now();
}
