package com.internyay.dto;

import lombok.*;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MediationHearingDto {
    public Long id;
    public String date;
    public String time;
    public String mediatorName;
    public String note;
}
