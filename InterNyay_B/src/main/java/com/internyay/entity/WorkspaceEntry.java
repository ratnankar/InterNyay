package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

// One thing on a workspace canvas: an excerpt, a note, a heading or a link between two of them
@Entity
@Table(name = "workspace_entries")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class WorkspaceEntry {

    public static final String EXCERPT = "excerpt";
    public static final String NOTE = "note";
    public static final String HEADING = "heading";
    public static final String LINK = "link";
    // Freehand drawing on the canvas (FingerDraw): body holds the points as JSON
    public static final String INK = "ink";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long accountId;

    // Client id of the workspace it belongs to
    @Column(nullable = false, length = 64)
    private String workspaceId;

    @Column(nullable = false, length = 64)
    private String clientId;

    // excerpt, note, heading, link or ink
    @Column(nullable = false, length = 16)
    private String kind;

    // Text of an excerpt, note or heading
    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    @Column(length = 16)
    private String color;

    // Place and size of the card on the canvas
    private double x;
    private double y;
    private double w;
    private double h;
    private int z;

    // Where an excerpt was taken from: the document and its name, the page (1 based) and the cut-out rectangle (0..1)
    @Column(length = 64)
    private String docId;

    @Column(length = 500)
    private String docName;

    private Integer page;
    private Double rx;
    private Double ry;
    private Double rw;
    private Double rh;

    // Small JPEG of an image excerpt, base64
    @Column(columnDefinition = "LONGTEXT")
    private String image;

    // For a link: client ids of the two entries it joins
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
