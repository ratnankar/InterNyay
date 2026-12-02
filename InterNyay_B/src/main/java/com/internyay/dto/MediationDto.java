package com.internyay.dto;

import com.internyay.entity.Case;
import com.internyay.entity.Mediation;
import lombok.*;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MediationDto {

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

    public Long id;
    public Long caseId;
    public String caseTitle;
    public String caseNo;
    public String clientName;
    public String court;
    public String district;
    public String title;
    public String hearingDate;
    public String hearingTime;
    public String mediatorName;
    public String status;
    public String disposalOutcome;
    public String disposedOn;
    public String createdAt;

    @Builder.Default
    public List<DocumentDto> documents = new ArrayList<>();

    @Builder.Default
    public List<MediationHearingDto> hearings = new ArrayList<>();

    public static String formatTime(LocalTime time) {
        return time == null ? null : time.format(TIME);
    }

    public static MediationDto from(Mediation m, List<MediationHearingDto> hearings, List<DocumentDto> documents) {
        Case c = m.getLegalCase();
        List<MediationHearingDto> history = hearings == null ? List.of() : hearings;

        String mediator = history.stream()
                .map(h -> h.mediatorName)
                .filter(n -> n != null && !n.isBlank())
                .findFirst()
                .orElse(null);

        MediationDto dto = MediationDto.builder()
                .id(m.getId())
                .caseId(c == null ? null : c.getId())
                .caseTitle(c == null ? null : c.getTitle())
                .caseNo(c == null ? null : c.getCaseNo())
                .clientName(c == null || c.getClient() == null ? null : c.getClient().getName())
                .court(c == null ? null : c.getCourt())
                .district(c == null ? null : c.getDistrict())
                .title(m.getTitle())
                .hearingDate(m.getHearingDate() == null ? null : m.getHearingDate().toString())
                .hearingTime(formatTime(m.getHearingTime()))
                .mediatorName(mediator)
                .status(m.getStatus())
                .disposalOutcome(m.getDisposalOutcome())
                .disposedOn(m.getDisposedOn() == null ? null : m.getDisposedOn().toString())
                .createdAt(m.getCreatedAt() == null ? null : m.getCreatedAt().toString())
                .build();

        dto.hearings.addAll(history);
        if (documents != null) dto.documents.addAll(documents);
        return dto;
    }
}
