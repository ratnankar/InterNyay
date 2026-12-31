package com.internyay.dto;

import com.internyay.entity.Hearing;
import com.internyay.util.OrderCutoff;
import lombok.*;

import java.time.LocalDate;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class HearingDto {

    public Long id;
    public Long caseId;
    public LocalDate date;
    public String time;
    public String notes;
    public String outcome;

    public String orderDocId;
    public String orderDocName;
    public Integer orderSeq;

    public String orderNumber;

    public boolean orderOnEcourts;
    public boolean orderDue;
    public boolean noOrderOnRecord;

    public String judgeName;

    public Integer causeListNo;

    public boolean ordersNotDeclared;
    public String ordersNotDeclaredReason;

    public String caseTitle;
    public String caseNo;

    public static HearingDto from(Hearing h) {
        return HearingDto.builder()
                .id(h.getId())
                .date(h.getDate())
                .time(h.getTime())
                .notes(h.getNotes())
                .outcome(h.getOutcome())
                .orderDocId(h.getOrderDocId())
                .orderDocName(h.getOrderDocName())
                .orderSeq(h.getOrderSeq())
                .orderNumber(h.getEcourtsOrderFile())
                .orderOnEcourts(h.getOrderDocId() == null
                        && h.getEcourtsOrderFile() != null && !h.getEcourtsOrderFile().isBlank())
                .orderDue(OrderCutoff.passed(h.getDate()))
                .noOrderOnRecord(h.getOrderDocId() == null && Boolean.TRUE.equals(h.getNoOrderOnRecord()))
                .judgeName(h.getJudgeName())
                .causeListNo(h.getCauseListNo())
                .caseId(h.getLegalCase().getId())
                .caseTitle(h.getLegalCase().getTitle())
                .caseNo(h.getLegalCase().getCaseNo())
                .build();
    }
}
