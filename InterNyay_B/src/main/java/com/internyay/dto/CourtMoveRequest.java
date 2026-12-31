package com.internyay.dto;

public record CourtMoveRequest(String district, String building, String floor, boolean correction) {
}
