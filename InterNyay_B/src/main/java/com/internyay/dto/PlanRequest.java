package com.internyay.dto;

import jakarta.validation.constraints.Min;
import lombok.*;

import java.util.List;

@Data @NoArgsConstructor @AllArgsConstructor
public class PlanRequest {
    private String code;
    private String name;
    private String tagline;
    @Min(0) private Integer priceMonthly;
    @Min(0) private Integer discountPrice;
    @Min(0) private Integer priceYearly;
    @Min(0) private Integer discountPriceYearly;
    private Boolean comingSoon;
    private String audience;
    private Boolean mostPopular;
    @Min(-1) private Integer associateLimit;
    private List<String> features;
    private List<String> featureKeys;
    private Integer sortOrder;
    private Boolean freeMonthly;
    private Boolean freeYearly;
    private Boolean enabled;
}
