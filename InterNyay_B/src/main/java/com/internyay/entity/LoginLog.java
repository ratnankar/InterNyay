package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "login_log")
@Getter @Setter @NoArgsConstructor
public class LoginLog {

    public enum EventType { LOGIN, LOGIN_FAILED, LOGOUT }
    public enum Method    { PASSWORD, GOOGLE }

    public enum App       { WEB, CALENDAR }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long userId;

    private String email;

    private String role;

    @Enumerated(EnumType.STRING)
    private EventType eventType;

    @Enumerated(EnumType.STRING)
    private Method method;

    @Enumerated(EnumType.STRING)
    private App app = App.WEB;

    private String failureReason;

    private String ipAddress;

    private String userAgent;

    private LocalDateTime createdAt = LocalDateTime.now();
}
