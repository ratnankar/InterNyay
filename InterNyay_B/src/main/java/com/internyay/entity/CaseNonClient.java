package com.internyay.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "case_non_clients")
@Getter @Setter @NoArgsConstructor
public class CaseNonClient extends CaseParty {

    @Column(length = 40)
    private String subType;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "case_id", nullable = false)
    private Case legalCase;
}
