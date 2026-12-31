package com.internyay.dto;

import com.internyay.entity.Plan;
import lombok.*;

import java.util.Arrays;
import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class PlanDto {
    public Long id;
    public String code;
    public String name;
    public String tagline;
    public Integer priceMonthly;
    public Integer discountPrice;
    public Integer discountPercent;
    public Integer priceYearly;
    public Integer discountPriceYearly;
    public Integer discountPercentYearly;
    public boolean comingSoon;
    public String audience;
    public boolean mostPopular;
    public Integer associateLimit;
    public List<String> features;
    public List<String> featureKeys;
    public Integer sortOrder;
    public boolean freeMonthly;
    public boolean freeYearly;
    public boolean enabled;
    public long usersCount;

    public static PlanDto from(Plan p) {
        return PlanDto.builder()
                .id(p.getId()).code(p.getCode()).name(p.getName()).tagline(p.getTagline())
                .priceMonthly(p.getPriceMonthly())
                .discountPrice(validDiscount(p.getPriceMonthly(), p.getDiscountPrice()) ? p.getDiscountPrice() : null)
                .discountPercent(validDiscount(p.getPriceMonthly(), p.getDiscountPrice())
                        ? percentOff(p.getPriceMonthly(), p.getDiscountPrice()) : null)
                .priceYearly(p.getPriceYearly())
                .discountPriceYearly(validDiscount(p.getPriceYearly(), p.getDiscountPriceYearly()) ? p.getDiscountPriceYearly() : null)
                .discountPercentYearly(validDiscount(p.getPriceYearly(), p.getDiscountPriceYearly())
                        ? percentOff(p.getPriceYearly(), p.getDiscountPriceYearly()) : null)
                .comingSoon(p.isComingSoon())
                .audience(p.getAudience() == null ? Plan.AUDIENCE_ADVOCATE : p.getAudience())
                .mostPopular(p.isMostPopular())
                .associateLimit(p.getAssociateLimit())
                .features(splitFeatures(p.getFeatures()))
                .featureKeys(p.getFeatureKeys() == null ? null
                        : Arrays.stream(p.getFeatureKeys().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList())
                .sortOrder(p.getSortOrder())
                .freeMonthly(p.isFreeFor(false))
                .freeYearly(p.isFreeFor(true))
                .enabled(p.isEnabled())
                .build();
    }

    private static boolean validDiscount(Integer price, Integer discountPrice) {
        return price != null && discountPrice != null
                && price > 0 && discountPrice >= 0
                && discountPrice < price;
    }

    public static int percentOff(int price, int discountPrice) {
        return (int) Math.round((price - discountPrice) * 100.0 / price);
    }

    public static List<String> splitFeatures(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        return Arrays.stream(raw.split("\\R")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }
}
