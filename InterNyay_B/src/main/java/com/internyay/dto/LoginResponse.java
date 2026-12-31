package com.internyay.dto;
import lombok.*;
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class LoginResponse {
    public String token;
    public UserDto user;
    public boolean reactivated;
    public boolean existingAccount;
}
