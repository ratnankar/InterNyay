package com.internyay.dto;

import com.internyay.entity.Client;
import lombok.*;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClientDto {

    public Long id;
    public String name;
    public String email;
    public String whatsappPhone;
    public String additionalPhone;
    public String address;
    public String relationType;
    public String relationName;
    public java.util.List<String> otherNames;
    public String profilePicture;
    public String type;
    public String customLabel;
    public LocalDateTime createdAt;

    public static java.util.List<String> splitNames(String stored) {
        if (stored == null || stored.isBlank()) return java.util.List.of();
        return java.util.Arrays.stream(stored.split("\\R"))
                .map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    public static ClientDto from(Client c) {
        return ClientDto.builder()
                .id(c.getId())
                .name(c.getName())
                .email(c.getEmail())
                .whatsappPhone(c.getWhatsapp_phone())
                .additionalPhone(c.getAdditional_phone())
                .address(c.getAddress())
                .relationType(c.getRelationType())
                .relationName(c.getRelationName())
                .otherNames(splitNames(c.getOtherNames()))
                .profilePicture(c.getProfilePicture())
                .type(c.getType() != null ? c.getType().getValue() : null)
                .customLabel(c.getCustomLabel() != null ? c.getCustomLabel().getValue() : null)
                .createdAt(c.getCreatedAt())
                .build();
    }
}
