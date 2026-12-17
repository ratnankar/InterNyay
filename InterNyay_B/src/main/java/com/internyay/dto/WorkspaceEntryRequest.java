package com.internyay.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// One canvas entry saved from the app. The limits match the ones the app already applies
public record WorkspaceEntryRequest(
        @NotBlank @Size(max = 64) String workspaceId,
        @NotBlank @Pattern(regexp = "excerpt|note|heading|link|ink") String kind,
        @Size(max = 20000) String body,
        @Size(max = 16) String color,
        double x,
        double y,
        double w,
        double h,
        int z,
        @Size(max = 64) String docId,
        @Size(max = 500) String docName,
        Integer page,
        Double rx,
        Double ry,
        Double rw,
        Double rh,
        @Size(max = 400000) String image,
        @Size(max = 64) String fromId,
        @Size(max = 64) String toId,
        @NotNull Long createdAt,
        @NotNull Long updatedAt) {
}
