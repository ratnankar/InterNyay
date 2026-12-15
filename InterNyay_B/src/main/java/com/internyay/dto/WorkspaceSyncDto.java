package com.internyay.dto;

import java.util.List;

// Workspaces and canvas entries changed since the app last asked, including deleted ones (deleted = true)
public record WorkspaceSyncDto(List<WorkspaceDto> workspaces, List<WorkspaceEntryDto> entries) {
}
