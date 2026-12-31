package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "judges")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Judge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "profile_id", nullable = false)
    private JudgeProfile profile;

    @Column(nullable = false)
    private String court;

    @Column(nullable = false)
    private String district;

    @Column(name = "court_id")
    private Long courtId;

    private String designation;
    private String courtRoomNo;
    private String building;
    private String floor;

    private String vcMeetingId;
    private String courtCode;
    private String courtEmail;

    @Column(length = 1000)
    private String virtualCourtLink;

    private String courtReaderName;
    private String courtReaderPhone;
    @Column(columnDefinition = "TEXT")
    private String jurisdiction;

    @Builder.Default
    @Column(name = "active", nullable = false, columnDefinition = "boolean default true")
    private boolean active = true;

    private LocalDateTime archivedAt;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public String getName() { return profile == null ? null : profile.getName(); }

    public String getPhoto() { return profile == null ? null : profile.getPhoto(); }

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
