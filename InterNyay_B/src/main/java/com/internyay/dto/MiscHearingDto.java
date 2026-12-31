package com.internyay.dto;

import lombok.*;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MiscHearingDto {
    public Long id;
    public String date;
    public String note;
    public Integer causeListNo;

    public String orderDocId;
    public String orderDocName;
    public boolean orderOnEcourts;
    public boolean orderDue;
    public boolean noOrderOnRecord;
}
