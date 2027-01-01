package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class MiscApplicationRequest {

    public String caseMode;

    public Long caseId;

    public Long clientId;
    @Size(max = 500) public String caseTitle;
    @Size(max = 255) public String caseNo;
    @Size(max = 255) public String fileNo;
    public String cnrNo;
    public String lookupToken;
    public String court;
    public String district;

    @Size(max = 30) public String courtNo;
    @Size(max = 255) public String building;
    @Size(max = 50) public String floor;

    public Long linkedCaseId;

    @NotBlank @Size(max = 255) public String applicationType;

    public String filingDate;
    public String hearingDate;

    @Size(max = 2000) public String note;

    public boolean isNewCase() { return "NEW".equalsIgnoreCase(caseMode == null ? "" : caseMode.trim()); }
}
