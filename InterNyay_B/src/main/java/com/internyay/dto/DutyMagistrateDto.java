package com.internyay.dto;

import com.internyay.entity.DutyMagistrate;
import lombok.*;

import java.time.LocalDate;

@Getter @Builder
public class DutyMagistrateDto {

    private Long id;

    private Long judgeId;
    private String court;
    private String district;
    private String courtRoomNo;
    private String judgeName;
    private String designation;

    private String workingDay;
    private String holiday;

    private LocalDate issuedOn;
    private LocalDate fromDate;
    private LocalDate tillDate;
    private boolean furtherOrder;

    public static DutyMagistrateDto from(DutyMagistrate d) {
        return DutyMagistrateDto.builder()
                .id(d.getId())
                .judgeId(d.getJudgeId())
                .court(d.getCourt())
                .district(d.getDistrict())
                .courtRoomNo(d.getCourtRoomNo())
                .judgeName(d.getJudgeName())
                .designation(d.getDesignation())
                .workingDay(d.getWorkingDay())
                .holiday(d.getHoliday())
                .issuedOn(d.getIssuedOn())
                .fromDate(d.getFromDate())
                .tillDate(d.getTillDate())
                .furtherOrder(Boolean.TRUE.equals(d.getFurtherOrder()))
                .build();
    }
}
