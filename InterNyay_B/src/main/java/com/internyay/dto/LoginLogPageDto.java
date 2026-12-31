package com.internyay.dto;

import lombok.*;

import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class LoginLogPageDto {

    public List<LoginLogDto> items;
    public int page;
    public int totalPages;
    public long totalElements;

    public long logins24h;
    public long failed24h;
}
