package com.internyay.dto;

import com.internyay.entity.Case;
import com.internyay.entity.JudgeOnLeave;
import lombok.*;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class HearingLeaveDto {

    private Long caseId;
    private String caseTitle;
    private String court;
    private String courtNo;
    private LocalDate hearingDate;

    private String judgeName;
    private String vcLink;
    private boolean onLeave;
    private LocalDate leaveFrom;
    private LocalDate leaveTo;
    private String reason;
    private Integer causeListNo;

    private static HearingLeaveDtoBuilder base(Case c, LocalDate hearingDate, Integer causeListNo) {
        return HearingLeaveDto.builder()
                .caseId(c.getId())
                .caseTitle(c.getTitle())
                .court(c.getCourt())
                .courtNo(c.getCourtNo())
                .hearingDate(hearingDate)
                .causeListNo(causeListNo);
    }

    public static HearingLeaveDto sitting(Case c, LocalDate hearingDate, String judgeName, String vcLink, Integer causeListNo) {
        return base(c, hearingDate, causeListNo)
                .judgeName(judgeName)
                .vcLink(vcLink)
                .onLeave(false)
                .build();
    }

    public static HearingLeaveDto onLeave(Case c, LocalDate hearingDate, String judgeName, String vcLink,
                                          JudgeOnLeave leave, Integer causeListNo) {
        return base(c, hearingDate, causeListNo)
                .judgeName(judgeName)
                .vcLink(vcLink)
                .onLeave(true)
                .leaveFrom(leave.getLeaveFrom())
                .leaveTo(leave.getLeaveTo())
                .reason(leave.getReason())
                .build();
    }

    public static HearingLeaveDto listingOnly(Case c, LocalDate hearingDate, Integer causeListNo) {
        return base(c, hearingDate, causeListNo)
                .onLeave(false)
                .build();
    }
}
