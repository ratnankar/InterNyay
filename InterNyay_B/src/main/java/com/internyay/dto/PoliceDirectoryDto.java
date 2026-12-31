package com.internyay.dto;

import lombok.*;

import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class PoliceDirectoryDto {

    private List<District> districts;
    private CawHeadquarter cawHeadquarter;
    private String sourceNote;

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Office {
        private Long id;
        private String post;
        private String address;
        private String email;
        private String phone;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class District {
        private Long id;
        private String name;
        private String range;
        private String court;
        private String defaultType;
        private String hq;
        private Office dcp;
        private List<Office> addlDcp;
        private Office caw;
        private List<SubDivision> subDivisions;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class SubDivision {
        private Long id;
        private String acp;
        private String address;
        private String email;
        private String phone;
        private List<Station> stations;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Station {
        private Long id;
        private String name;
        private String phone;
        private String email;
        private String address;
        private String pin;
    }

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class CawHeadquarter {
        private String post;
        private String address;
        private String note;
    }
}
