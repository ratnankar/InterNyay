package com.internyay.dto;

import com.internyay.entity.AssociateAttendance;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttendanceDto {

    public Long id;
    public Long associateId;
    public LocalDate date;
    public String status;
    public String note;

    public static AttendanceDto from(AssociateAttendance a) {
        return AttendanceDto.builder()
                .id(a.getId())
                .associateId(a.getAssociateId())
                .date(a.getAttendanceDate())
                .status(a.getStatus())
                .note(a.getNote())
                .build();
    }
}
