package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "courts",
       uniqueConstraints = @UniqueConstraint(name = "uk_court_place",
               columnNames = {"court", "district", "building", "floor", "court_no"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Court {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String court;

    @Column(nullable = false, length = 100)
    private String district;

    @Column(name = "building", nullable = false, length = 50)
    private String building;

    @Builder.Default
    @Column(name = "floor", nullable = false, length = 50)
    private String floor = "";

    @Column(name = "court_no", nullable = false, length = 50)
    private String courtNo;

    @Builder.Default
    @Column(name = "state", nullable = false, length = 50)
    private String state = "";

    @Column(name = "high_court", nullable = false)
    private boolean highCourt;

    @Column(name = "mahila_court", nullable = false, columnDefinition = "boolean default false")
    private boolean mahilaCourt;

    @Column(name = "juvenile_justice_board", nullable = false, columnDefinition = "boolean default false")
    private boolean juvenileJusticeBoard;
}
