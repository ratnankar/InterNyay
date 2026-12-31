package com.internyay.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
public class CaseRequest {

    @NotBlank @Size(max = 500) public String title;
    public String caseNo;
    @NotBlank public String court;

    public String district;

    @Size(max = 30) public String courtNo;
    @Size(max = 255) public String building;
    @Size(max = 50) public String floor;

    @Size(max = 255) public String fileNo;

    public Integer fileSeq;

    public Boolean noFileNumber;

    public Boolean exchangeFileNo;

    public String cnrNo;

    public String filingDate;

    @Size(max = 255) public String caseStage;
    @Size(max = 1000) public String actsSections;
    public String registrationDate;
    public String firstHearingDate;
    public String decisionDate;
    @Size(max = 255) public String disposalNature;

    public String clientSide;

    public List<@Valid CasePartyRequest> opponents;

    public String caseNature;
    @Size(max = 255) public String reliefSought;
    @Size(max = 255) public String caseType;

    @Size(max = 100) public String firNo;
    @Size(max = 255) public String firSection;
    @Size(max = 255) public String policeStation;

    @Size(max = 50) public String chequeNo;
    public String chequeDate;
    public String memoDate;
    @Size(max = 255) public String bouncingReason;
    public String claimAmount;
    public String noticeDate;

    public String status;
    public String description;

    public String nextHearing;

    public String addMode;

    public String lookupToken;

    @com.fasterxml.jackson.annotation.JsonIgnore
    public boolean idsOptional;

    @com.fasterxml.jackson.annotation.JsonIgnore
    public boolean miscOnly;

    public boolean isCnrMode() { return "CNR".equalsIgnoreCase(addMode == null ? "" : addMode.trim()); }

    public Long clientId;

    public List<Long> additionalClientIds;

    public Map<Long, String> clientSubTypes;

    public Map<Long, String> clientCaseNames;

    public List<@Valid CasePartyRequest> nonClients;

    public String feeType;
    public String totalFeeAmount;
    public Boolean totalFeePaid;

    public String initialAmount;
    public Boolean initialPaid;

    public String dateWiseAmount;
    public List<HearingFeeRequest> hearingFees;

    public List<StageFeeRequest> stageFees;

    public void clearFees() {
        this.feeType = null;
        this.totalFeeAmount = null;
        this.totalFeePaid = null;
        this.initialAmount = null;
        this.initialPaid = null;
        this.dateWiseAmount = null;
        this.hearingFees = null;
        this.stageFees = null;
    }
}
