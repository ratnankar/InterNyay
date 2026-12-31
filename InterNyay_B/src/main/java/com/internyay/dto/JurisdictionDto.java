package com.internyay.dto;

import lombok.*;

import java.util.List;

public class JurisdictionDto {

    private JurisdictionDto() {}

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Tribunal {
        private Long id;
        private String kind;
        private String name;
        private String location;
        private String phone;
        private String districtsLabel;
        private String amountLabel;
        private String jurisdictionText;
        private String note;
        private List<String> stations;
        private List<Long> stationIds;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Commission {
        private Long id;
        private String kind;
        private String name;
        private String location;
        private List<String> stations;
        private List<Long> stationIds;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Drt {
        private List<Tribunal> tribunals;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Consumer {
        private List<Commission> commissions;
    }
}
