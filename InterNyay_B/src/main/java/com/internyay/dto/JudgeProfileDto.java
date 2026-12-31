package com.internyay.dto;

import com.internyay.entity.JudgeProfile;

import java.util.List;

public record JudgeProfileDto(Long id, String name, String photo, boolean active,
                              int courtCount, List<String> courts, List<String> courtNames, List<JudgeSeatDto> seats) {

    public static JudgeProfileDto from(JudgeProfile p, List<String> courts, List<String> courtNames, List<JudgeSeatDto> seats) {
        return new JudgeProfileDto(p.getId(), p.getName(), p.getPhoto(), p.isActive(), courts.size(), courts, courtNames, seats);
    }
}
