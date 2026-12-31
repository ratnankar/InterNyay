package com.internyay.dto;

import lombok.*;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FileNumberSummaryDto {

    public int nextNumber;

    public int maxOccupied;

    public int occupiedCount;

    public List<Released> released;

    public List<Occupied> occupied;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Released {

        public int number;

        public String caseTitle;
        public String caseNo;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Occupied {

        public int number;

        public long caseId;
        public String caseTitle;
        public String caseNo;
    }
}
