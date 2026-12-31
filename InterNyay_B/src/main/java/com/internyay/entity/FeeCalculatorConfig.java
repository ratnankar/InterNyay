package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "fee_calculator_config")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class FeeCalculatorConfig {

    public static final long ROW_ID = 1L;

    @Id
    private Long id;

    @Column(nullable = false, columnDefinition = "LONGTEXT")
    private String config;

    private LocalDateTime updatedAt;
}
