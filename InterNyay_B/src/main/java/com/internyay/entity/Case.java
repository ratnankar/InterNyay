package com.internyay.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.SQLRestriction;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@SQLRestriction("(deleted IS NULL OR deleted = 0)")
@Entity
@Table(name = "cases", indexes = {
        @Index(name = "idx_cases_next_hearing", columnList = "next_hearing"),
        @Index(name = "idx_cases_cnr_no", columnList = "cnr_no"),
        @Index(name = "idx_cases_user_status", columnList = "user_id, status")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Case {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 500)
    private String title;

    private String caseNo;

    private String fileNo;

    private Integer fileSeq;

    @Column(nullable = false)
    @Builder.Default
    private Boolean deleted = false;

    private LocalDateTime deletedAt;

    private String cnrNo;

    @Column(name = "misc_portal", nullable = false)
    @Builder.Default
    private boolean miscPortal = false;

    private LocalDate filingDate;

    @Column(length = 255) private String caseStage;
    @Column(length = 1000) private String actsSections;
    private LocalDate registrationDate;
    private LocalDate firstHearingDate;
    private LocalDate decisionDate;
    @Column(length = 255) private String disposalNature;

    @Column(length = 20)
    private String clientSide;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "court_id", nullable = false, foreignKey = @ForeignKey(name = "fk_cases_court"))
    private Court courtPlace;

    private String courtNo;

    private String building;
    private String floor;

    private String caseNature;

    private String reliefSought;

    private String caseType;

    private String firNo;
    private String firSection;
    private String policeStation;

    @Column(name = "police_station_id")
    private Long policeStationId;

    @Column(length = 50)
    private String chequeNo;
    private LocalDate chequeDate;
    private LocalDate memoDate;
    private String bouncingReason;
    @Column(precision = 14, scale = 2)
    private BigDecimal claimAmount;
    private LocalDate noticeDate;

    private String status;
    private String description;
    private LocalDate nextHearing;

    @Column(name = "listing_no")
    private Integer causeListNo;

    private LocalDate listingDate;

    @Builder.Default
    private String feeType = "TOTAL";

    @Column(precision = 12, scale = 2)
    private BigDecimal totalFeeAmount;

    private LocalDate totalFeeAmountDate;

    @Builder.Default
    private boolean totalFeePaid = false;

    @Column(precision = 12, scale = 2)
    private BigDecimal initialAmount;

    private LocalDate initialAmountDate;

    @Builder.Default
    private boolean initialPaid = false;

    @Column(precision = 12, scale = 2)
    private BigDecimal dateWiseAmount;

    @OneToMany(mappedBy = "legalCase", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<HearingFee> hearingFees = new ArrayList<>();

    @OneToMany(mappedBy = "legalCase", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    @BatchSize(size = 50)
    @Builder.Default
    private List<StageFee> stageFees = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "client_id")
    private Client client;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "case_additional_clients",
            joinColumns = @JoinColumn(name = "case_id"),
            inverseJoinColumns = @JoinColumn(name = "client_id"))
    @OrderColumn(name = "position")
    @BatchSize(size = 50)
    @Builder.Default
    private List<Client> additionalClients = new ArrayList<>();

    @OneToMany(mappedBy = "legalCase", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    @BatchSize(size = 50)
    @Builder.Default
    private List<CaseOpponent> opponents = new ArrayList<>();

    @OneToMany(mappedBy = "legalCase", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    @BatchSize(size = 50)
    @Builder.Default
    private List<CaseNonClient> nonClients = new ArrayList<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "case_client_sub_types", joinColumns = @JoinColumn(name = "case_id"))
    @MapKeyColumn(name = "client_id")
    @Column(name = "sub_type", length = 40)
    @BatchSize(size = 50)
    @Builder.Default
    private Map<Long, String> clientSubTypes = new HashMap<>();

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "case_client_names", joinColumns = @JoinColumn(name = "case_id"))
    @MapKeyColumn(name = "client_id")
    @Column(name = "case_name", length = 255, nullable = false)
    @BatchSize(size = 50)
    @Builder.Default
    private Map<Long, String> clientCaseNames = new HashMap<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    private Boolean whatsappReminders;

    public String getCourt() {
        return courtPlace == null ? null : courtPlace.getCourt();
    }

    public String getDistrict() {
        String d = courtPlace == null ? null : courtPlace.getDistrict();
        return d == null || d.isEmpty() ? null : d;
    }

    public boolean isWhatsappReminderPreferenceOn() {
        return whatsappReminders == null || whatsappReminders;
    }

    public boolean hasClientWhatsappNumber() {
        if (client != null && hasText(client.getWhatsapp_phone())) return true;
        if (additionalClients != null) {
            for (Client cl : additionalClients) {
                if (cl != null && hasText(cl.getWhatsapp_phone())) return true;
            }
        }
        return false;
    }

    private static boolean hasText(String s) {
        return s != null && !s.isBlank();
    }

    public boolean isWhatsappRemindersEnabled() {
        return isWhatsappReminderPreferenceOn() && hasClientWhatsappNumber();
    }

    private Integer reminderDaysBefore;

    public int getReminderDaysBeforeOrDefault() {
        return (reminderDaysBefore == null || reminderDaysBefore != 2) ? 1 : 2;
    }

    @Column(updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (this.createdAt == null) this.createdAt = now;
        if (this.updatedAt == null) this.updatedAt = this.createdAt;
    }

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
