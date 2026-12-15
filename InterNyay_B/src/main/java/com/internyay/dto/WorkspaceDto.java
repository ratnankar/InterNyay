package com.internyay.dto;

import com.internyay.entity.Workspace;

// A workspace as sent to and from the app. deleted is true for a workspace that was removed
public record WorkspaceDto(
        String id,
        String name,
        Long caseId,
        String caseTitle,
        long createdAt,
        long updatedAt,
        boolean deleted) {

    public static WorkspaceDto of(Workspace w) {
        return new WorkspaceDto(w.getClientId(), w.getName(), w.getCaseId(), w.getCaseTitle(),
                w.getCreatedAt(), w.getUpdatedAt(), w.getDeletedAt() != null);
    }
}
