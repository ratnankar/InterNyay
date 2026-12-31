package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.List;

public class JurisdictionRequests {

    private JurisdictionRequests() {}

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class TribunalRequest {
        @Size(max = 20) private String kind;
        @NotBlank @Size(max = 300) private String name;
        @Size(max = 500) private String location;
        @Size(max = 100) private String phone;
        @Size(max = 500) private String districtsLabel;
        @Size(max = 200) private String amountLabel;
        private String jurisdictionText;
        private String note;
        private List<Long> stationIds;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CommissionRequest {
        @Size(max = 20) private String kind;
        @NotBlank @Size(max = 300) private String name;
        @Size(max = 500) private String location;
        private List<Long> stationIds;
    }
}
