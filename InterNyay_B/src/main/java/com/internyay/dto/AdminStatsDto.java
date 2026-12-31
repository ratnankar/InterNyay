package com.internyay.dto;

import lombok.*;

import java.util.List;
import java.util.Map;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class AdminStatsDto {

    public long users;
    public long admins;
    public long associates;

    public long totalCases;
    public long totalClients;

    public long hearingsNext7Days;

    public long totalJudges;
    public long judgesOnLeaveToday;
    public long totalBailRosterEntries;
    public long totalDutyMagistrateEntries;
    public long totalPoliceStations;

    public Map<String, Long> casesByStatus;
    public Map<String, Long> casesByType;
    public Map<String, Long> casesByCourt;

    public List<Month> monthly;

    public record Month(String month, long cases, long clients) {}
}
