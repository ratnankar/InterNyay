package com.internyay.dto;

import lombok.*;

import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class PlanMigrateResult {
    public String fromCode;
    public String toCode;
    public boolean dryRun;
    public int total;
    public int moved;
    public List<Skipped> skipped;

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Skipped {
        public Long id;
        public String name;
        public String email;
        public String reason;
    }
}
