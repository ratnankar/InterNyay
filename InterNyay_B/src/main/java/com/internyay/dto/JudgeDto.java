package com.internyay.dto;

import com.internyay.entity.Judge;
import lombok.*;

import java.util.List;

@Getter @Builder(toBuilder = true)
public class JudgeDto {

    private Long id;
    private Long judgeId;
    private String name;
    private String court;
    private String district;
    private Long courtId;
    private String designation;
    private String courtRoomNo;
    private String building;
    private String floor;
    private String photo;
    private String vcMeetingId;
    private String courtCode;
    private String courtEmail;
    private String virtualCourtLink;
    private String courtReaderName;
    private String courtReaderPhone;
    private String jurisdiction;
    private boolean mahilaCourt;
    private boolean vacant;
    private List<CourtNoRecordDto> courtNoHistory;
    private int courtCount;
    private List<String> otherCourts;

    public static JudgeDto from(Judge j, List<CourtNoRecordDto> courtNoHistory) {
        return JudgeDto.builder()
                .id(j.getId())
                .judgeId(j.getProfile().getId())
                .name(j.getName())
                .court(j.getCourt())
                .district(j.getDistrict())
                .courtId(j.getCourtId())
                .designation(j.getDesignation())
                .courtRoomNo(j.getCourtRoomNo())
                .building(j.getBuilding())
                .floor(j.getFloor())
                .photo(j.getPhoto())
                .vcMeetingId(j.getVcMeetingId())
                .courtCode(j.getCourtCode())
                .courtEmail(j.getCourtEmail())
                .virtualCourtLink(j.getVirtualCourtLink())
                .courtReaderName(j.getCourtReaderName())
                .courtReaderPhone(j.getCourtReaderPhone())
                .jurisdiction(j.getJurisdiction())
                .vacant(j.getProfile().isVacant())
                .courtNoHistory(courtNoHistory)
                .courtCount(1)
                .otherCourts(List.of())
                .build();
    }
}
