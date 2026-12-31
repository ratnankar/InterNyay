package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "ecourts_imports")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class EcourtsImport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private Long accountId;

    @Column(nullable = false, columnDefinition = "MEDIUMTEXT")
    private String data;

    @Column(nullable = false)
    private long updatedAt;
}
