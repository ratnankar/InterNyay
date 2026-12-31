package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "contact_replies")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ContactReply {

    public static final String EMAIL = "EMAIL";
    public static final String ACCOUNT = "ACCOUNT";
    public static final String BOTH = "BOTH";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long messageId;

    @Column(nullable = false)
    private String adminName;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(length = 10)
    private String channel;

    private Boolean emailed;

    @Builder.Default
    @Column(updatable = false, nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public boolean shownToUser() {
        return !EMAIL.equals(channel);
    }
}
