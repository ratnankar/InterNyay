package com.internyay.dto;

import com.internyay.entity.DistrictPdf;
import lombok.*;

import java.time.LocalDateTime;

@Getter @Builder
public class DistrictPdfDto {

    private String section;
    private String court;
    private String district;
    private String fileName;
    private Long sizeBytes;
    private LocalDateTime updatedAt;

    public static DistrictPdfDto from(DistrictPdf p) {
        return DistrictPdfDto.builder()
                .section(p.getSection().name())
                .court(p.getCourt())
                .district(p.getDistrict())
                .fileName(p.getPdfFileName())
                .sizeBytes(p.getPdfSizeBytes())
                .updatedAt(p.getUpdatedAt() != null ? p.getUpdatedAt() : p.getCreatedAt())
                .build();
    }
}
