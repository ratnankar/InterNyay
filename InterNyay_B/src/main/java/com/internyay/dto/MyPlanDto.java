package com.internyay.dto;

import lombok.*;

import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class MyPlanDto {
    public PlanDto current;
    public long associatesUsed;
    public List<PlanDto> available;
}
