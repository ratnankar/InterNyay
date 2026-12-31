package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;

@Data
public class JudgeRequest {

    private Long judgeId;

    private String newJudgeName;

    private String newJudgePhoto;

    @NotBlank(message = "Designation is required")
    private String designation;

    @NotBlank(message = "Court is required")
    private String court;

    private String district;

    private String courtRoomNo;

    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
    private LocalDate courtNoFrom;

    private Boolean courtNoCorrection;

    private String building;
    private String floor;
    private String vcMeetingId;

    @Size(max = 255, message = "Court code is too long")
    private String courtCode;

    @Pattern(
        regexp = "^$|^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
        message = "Enter a valid court email address"
    )
    private String courtEmail;

    @Pattern(
        regexp = "^$|^https?://\\S+$",
        message = "Virtual court hearing link must start with http:// or https://"
    )
    private String virtualCourtLink;

    private String courtReaderName;

    @Pattern(
        regexp = "^$|^(\\+91[\\s-]?|0)?[6-9]\\d{9}$",
        message = "Enter a valid 10-digit Indian mobile number (optionally with +91)"
    )
    private String courtReaderPhone;

    private String jurisdiction;
}
