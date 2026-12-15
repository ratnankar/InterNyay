package com.internyay.repository;

import com.internyay.entity.Workspace;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

// Workspaces of the InterNyay Scan app
public interface WorkspaceRepository extends JpaRepository<Workspace, Long> {

    long countByAccountId(Long accountId);

    Optional<Workspace> findByAccountIdAndClientId(Long accountId, String clientId);

    // Workspaces (and deletions) changed after the given time, oldest change first
    List<Workspace> findByAccountIdAndUpdatedAtGreaterThanOrderByUpdatedAtAsc(Long accountId, long since);
}
