package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "option_items")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class OptionItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "list_key", nullable = false, length = 40)
    private String listKey;

    @Builder.Default
    @Column(nullable = false, length = 300)
    private String parent = "";

    @Column(nullable = false)
    private String value;

    @Column(nullable = false)
    private String label;

    @Builder.Default
    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    @Builder.Default
    @Column(nullable = false)
    private boolean enabled = true;

    @Builder.Default
    @Column(nullable = false)
    private boolean locked = false;
}
