package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "app_notes")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AppNote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long accountId;

    @Column(nullable = false, length = 64)
    private String clientId;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(columnDefinition = "LONGTEXT")
    private String ink;

    @Column(nullable = false)
    private boolean pinned;

    private Long caseId;

    @Column(length = 500)
    private String caseTitle;

    @Column(nullable = false)
    private long createdAt;

    @Column(nullable = false)
    private long updatedAt;

    private Long deletedAt;
}
