package com.internyay.repository;

import com.internyay.entity.WorkspaceEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WorkspaceEntryRepository extends JpaRepository<WorkspaceEntry, Long> {

    long countByAccountIdAndWorkspaceId(Long accountId, String workspaceId);

    Optional<WorkspaceEntry> findByAccountIdAndClientId(Long accountId, String clientId);

    List<WorkspaceEntry> findByAccountIdAndUpdatedAtGreaterThanOrderByUpdatedAtAsc(Long accountId, long since);

    List<WorkspaceEntry> findByAccountIdAndWorkspaceIdAndDeletedAtIsNull(Long accountId, String workspaceId);
}
