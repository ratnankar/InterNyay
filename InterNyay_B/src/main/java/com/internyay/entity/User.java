package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "users",
        uniqueConstraints = @UniqueConstraint(name = "uk_users_email_role",
                columnNames = {"email", "role"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private String password;

    @Column(length = 100)
    private String txnPin;

    private Integer txnPinAttempts;

    private LocalDateTime txnPinLockedUntil;

    private LocalDateTime txnPinChangedAt;

    @Builder.Default
    private boolean passwordSet = true;

    @Column(length = 64)
    private String googleId;

    @Column(length = 30)
    private String planCode;

    private Integer dailyHearingLimit;

    private String phone;
    private String barNo;
    @Column(length = 1000)
    private String specialization;
    private String chamber;

    @Column(length = 500)
    private String courtPreferences;

    @Column(columnDefinition = "LONGTEXT")
    private String profilePicture;

    private String upiId;

    private String qrCodeId;

    @Builder.Default
    @Column(nullable = false)
    private String role = "ADVOCATE";

    @Builder.Default
    @Column(nullable = false)
    private Boolean active = true;

    @Builder.Default
    private Boolean selfDeactivated = false;

    @Column(unique = true, length = 20)
    private String advocateCode;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "advocate_id")
    private User advocate;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "corporate_id")
    private User corporate;

    @Builder.Default
    @Column(name = "corporate_account", nullable = false)
    private boolean corporateAccount = false;

    @Column(name = "associate_limit")
    private Integer associateLimit;

    @Builder.Default
    @Column(updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt;

    private LocalDateTime lastLoginAt;

    private LocalDateTime passwordChangedAt;

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }

    public static final String ADMIN     = "ADMIN";
    public static final String ADVOCATE  = "ADVOCATE";
    public static final String ASSOCIATE = "ASSOCIATE";

    public static final String NO_PASSWORD_MESSAGE =
            "This account signs in with Google and has no password yet. "
          + "Set a password on your Profile page first.";

    public boolean hasPassword() {
        return passwordSet;
    }

    public boolean hasTxnPin() {
        return txnPin != null && !txnPin.isBlank();
    }

    public boolean isAdmin() {
        return ADMIN.equalsIgnoreCase(role);
    }

    public boolean isAssociate() {
        return ASSOCIATE.equalsIgnoreCase(role);
    }

    public boolean isAdvocate() {
        return ADVOCATE.equalsIgnoreCase(role);
    }
}
