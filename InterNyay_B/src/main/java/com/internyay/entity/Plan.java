package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "plans", uniqueConstraints = @UniqueConstraint(name = "uk_plans_code", columnNames = "code"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Plan {

    public static final String AUDIENCE_ADVOCATE = "ADVOCATE";
    public static final String AUDIENCE_BUSINESS = "BUSINESS";
    public static final String AUDIENCE_BOTH = "BOTH";
    public static final String AUDIENCE_CORPORATE = "CORPORATE";

    public static final String FREE = "FREE";
    public static final String BASIC = "BASIC";
    public static final String PROFESSIONAL = "PROFESSIONAL";
    public static final String BUSINESS = "BUSINESS";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 30)
    private String code;

    @Column(nullable = false)
    private String name;

    private String tagline;

    private Integer priceMonthly;

    private Integer discountPrice;

    private Integer priceYearly;

    private Integer discountPriceYearly;

    @Builder.Default
    @Column(nullable = false)
    private boolean comingSoon = false;

    @Builder.Default
    @Column(nullable = false, length = 20)
    private String audience = AUDIENCE_ADVOCATE;

    @Builder.Default
    @Column(nullable = false)
    private boolean mostPopular = false;

    @Builder.Default
    @Column(nullable = false)
    private Integer associateLimit = 0;

    @Column(columnDefinition = "LONGTEXT")
    private String features;

    @Column(columnDefinition = "TEXT")
    private String featureKeys;

    @Builder.Default
    @Column(nullable = false)
    private Integer sortOrder = 0;

    @Builder.Default
    @Column(nullable = false)
    private boolean freeMonthly = false;

    @Builder.Default
    @Column(nullable = false)
    private boolean freeYearly = false;

    @Builder.Default
    @Column(nullable = false)
    private boolean enabled = true;

    public boolean isFreeFor(boolean yearly) {
        return yearly ? freeYearlyRule() : freeMonthlyRule() || freeYearlyRule();
    }

    private boolean freeYearlyRule() {
        return freeYearly || (priceYearly != null && priceYearly > 0 && discountPriceYearly != null && discountPriceYearly == 0);
    }

    private boolean freeMonthlyRule() {
        return freeMonthly
                || (priceMonthly != null && priceMonthly == 0)
                || (priceMonthly != null && priceMonthly > 0 && discountPrice != null && discountPrice == 0);
    }
}
