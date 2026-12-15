package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

// A workspace of the InterNyay Scan app: a canvas where excerpts, notes and headings are collected and linked
@Entity
@Table(name = "workspaces")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Workspace {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Account (advocate or associate) that owns the workspace; nobody else can read it
    @Column(nullable = false)
    private Long accountId;

    // Id the app gave the workspace
    @Column(nullable = false, length = 64)
    private String clientId;

    @Column(nullable = false)
    private String name;

    // Case the workspace is about, plain numbers so deleting the case keeps the workspace
    private Long caseId;

    @Column(length = 500)
    private String caseTitle;

    // Epoch milliseconds, set by the app
    @Column(nullable = false)
    private long createdAt;

    @Column(nullable = false)
    private long updatedAt;

    // Set when the workspace was deleted; the row stays so the deletion reaches the other devices
    private Long deletedAt;
}
