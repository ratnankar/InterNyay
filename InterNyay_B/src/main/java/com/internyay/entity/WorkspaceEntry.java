package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "workspace_entries")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class WorkspaceEntry {

    public static final String EXCERPT = "excerpt";
    public static final String NOTE = "note";
    public static final String HEADING = "heading";
    public static final String LINK = "link";
    public static final String INK = "ink";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long accountId;

    @Column(nullable = false, length = 64)
    private String workspaceId;

    @Column(nullable = false, length = 64)
    private String clientId;

    @Column(nullable = false, length = 16)
    private String kind;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(length = 16)
    private String color;

    private double x;
    private double y;
    private double w;
    private double h;
    private int z;

    @Column(length = 64)
    private String docId;

    @Column(length = 500)
    private String docName;

    private Integer page;
    private Double rx;
    private Double ry;
    private Double rw;
    private Double rh;

    @Column(columnDefinition = "LONGTEXT")
    private String image;

    @Column(length = 64)
    private String fromId;

    @Column(length = 64)
    private String toId;

    @Column(nullable = false)
    private long createdAt;

    @Column(nullable = false)
    private long updatedAt;

    private Long deletedAt;
}
