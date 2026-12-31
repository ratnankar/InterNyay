package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

@Entity
@Table(name = "clients")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Client {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String email;

    private String whatsapp_phone;
    private String additional_phone;
    private String address;

    @Column(length = 10)
    private String relationType;
    private String relationName;

    @Column(columnDefinition = "TEXT")
    private String otherNames;

    @Column(columnDefinition = "LONGTEXT")
    private String profilePicture;

    @Enumerated(EnumType.STRING)
    private ClientType type = ClientType.INDIVIDUAL;

    @Enumerated(EnumType.STRING)
    private CustomLabel customLabel;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt;

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }

    public enum ClientType {

        INDIVIDUAL("INDIVIDUAL"),
        COMPANY("COMPANY"),
        BANK("BANK"),
        FINANCIAL_INSTITUTE("FINANCIAL INSTITUTE"),
        SOCIETY_NGO("SOCIETY/NGO"),
        FOREIGN_CLIENT("FOREIGN CLIENT"),
        HOSPITAL_MEDICAL_INSTITUTE("HOSPITAL/MEDICAL INSTITUTE"),
        ASSOCIATION("ASSOCIATION"),
        OTHER("OTHER");

        private final String value;

        ClientType(String value) {
            this.value = value;
        }

        @JsonCreator
        public static ClientType fromValue(String value) {
            for (ClientType type : ClientType.values()) {
                if (type.value.equalsIgnoreCase(value)) {
                    return type;
                }
            }
            throw new IllegalArgumentException("Invalid ClientType: " + value);
        }

        @JsonValue
        public String getValue() {
            return value;
        }
    }

    public enum CustomLabel {

        LEGAL_AID("Legal Aid"),
        PRO_BONO("Pro Bono"),
        CORPORATE_PANEL("Corporate Panel"),
        PRIVATE("Private");

        private final String value;

        CustomLabel(String value) {
            this.value = value;
        }

        @JsonCreator
        public static CustomLabel fromValue(String value) {
            for (CustomLabel type : CustomLabel.values()) {
                if (type.value.equalsIgnoreCase(value)) {
                    return type;
                }
            }
            throw new IllegalArgumentException("CustomLabel: " + value);
        }

        @JsonValue
        public String getValue() {
            return value;
        }
    }
}
