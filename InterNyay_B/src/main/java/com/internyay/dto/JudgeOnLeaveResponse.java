package com.internyay.dto;

import lombok.*;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JudgeOnLeaveResponse {

    private List<JudgeOnLeaveDto> onLeaveToday;

    private List<JudgeOnLeaveDto> upcoming;

    private List<JudgeOnLeaveDto> past;
}
