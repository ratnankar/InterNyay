package com.internyay.repository;

import com.internyay.entity.Workspace;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WorkspaceRepository extends JpaRepository<Workspace, Long> {

    long countByAccountId(Long accountId);

    Optional<Workspace> findByAccountIdAndClientId(Long accountId, String clientId);

    List<Workspace> findByAccountIdAndUpdatedAtGreaterThanOrderByUpdatedAtAsc(Long accountId, long since);
}
