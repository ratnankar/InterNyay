package com.internyay.repository;

import com.internyay.entity.WorkspaceEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

// Excerpts, notes, headings and links on the workspace canvases
public interface WorkspaceEntryRepository extends JpaRepository<WorkspaceEntry, Long> {

    long countByAccountIdAndWorkspaceId(Long accountId, String workspaceId);

    Optional<WorkspaceEntry> findByAccountIdAndClientId(Long accountId, String clientId);

    List<WorkspaceEntry> findByAccountIdAndUpdatedAtGreaterThanOrderByUpdatedAtAsc(Long accountId, long since);

    // Everything on one workspace that is not deleted yet
    List<WorkspaceEntry> findByAccountIdAndWorkspaceIdAndDeletedAtIsNull(Long accountId, String workspaceId);
}
