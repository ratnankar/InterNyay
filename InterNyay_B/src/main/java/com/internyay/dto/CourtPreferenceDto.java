package com.internyay.dto;

import lombok.*;

import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CourtPreferenceDto {

    public List<Long> saved;

    public boolean custom;

    public List<Place> effective;

    public Long defaultId;

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Place {
        public Long id;
        public String court;
        public String district;
        public String state;
        public long cases;
    }
}
