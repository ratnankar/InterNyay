package com.internyay.dto;

import java.util.List;

public record WorkspaceSyncDto(List<WorkspaceDto> workspaces, List<WorkspaceEntryDto> entries) {
}
