package com.internyay.dto;

import lombok.*;

import java.util.List;

@Data @NoArgsConstructor @AllArgsConstructor
public class CourtPreferenceRequest {
    private List<Long> courtIds;
}
