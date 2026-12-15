package com.internyay.dto;

import com.internyay.entity.WorkspaceEntry;

// A canvas entry as sent to and from the app. deleted is true for an entry that was removed
public record WorkspaceEntryDto(
        String id,
        String workspaceId,
        String kind,
        String body,
        String color,
        double x,
        double y,
        double w,
        double h,
        int z,
        String docId,
        String docName,
        Integer page,
        Double rx,
        Double ry,
        Double rw,
        Double rh,
        String image,
        String fromId,
        String toId,
        long createdAt,
        long updatedAt,
        boolean deleted) {

    public static WorkspaceEntryDto of(WorkspaceEntry e) {
        return new WorkspaceEntryDto(e.getClientId(), e.getWorkspaceId(), e.getKind(), e.getBody(), e.getColor(),
                e.getX(), e.getY(), e.getW(), e.getH(), e.getZ(), e.getDocId(), e.getDocName(), e.getPage(),
                e.getRx(), e.getRy(), e.getRw(), e.getRh(), e.getImage(), e.getFromId(), e.getToId(),
                e.getCreatedAt(), e.getUpdatedAt(), e.getDeletedAt() != null);
    }
}
