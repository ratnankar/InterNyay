package com.internyay.dto;

import com.internyay.entity.Client;
import lombok.*;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClientRefDto {

    public Long id;
    public String name;
    public String email;

    public static ClientRefDto from(Client c) {
        return ClientRefDto.builder()
                .id(c.getId())
                .name(c.getName())
                .email(c.getEmail())
                .build();
    }
}
