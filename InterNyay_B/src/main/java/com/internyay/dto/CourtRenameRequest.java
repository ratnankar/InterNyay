package com.internyay.dto;

public record CourtRenameRequest(String level, String court, String district, String building, String floor, String newName) {
}
