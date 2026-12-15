package com.internyay.service;

import com.internyay.dto.*;
import com.internyay.entity.Workspace;
import com.internyay.entity.WorkspaceEntry;
import com.internyay.repository.WorkspaceEntryRepository;
import com.internyay.repository.WorkspaceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

// Workspaces of the InterNyay Scan app. Every call is scoped to one account, so someone else's workspace is never
// reachable. When the same thing is saved from two phones, the newest edit (updatedAt) wins
@Service
@RequiredArgsConstructor
public class WorkspaceService {

    static final int MAX_WORKSPACES_PER_ACCOUNT = 200;
    static final int MAX_ENTRIES_PER_WORKSPACE = 1000;

    private final WorkspaceRepository workspaces;
    private final WorkspaceEntryRepository entries;

    // Everything changed after "since" (epoch milliseconds, 0 for everything)
    @Transactional(readOnly = true)
    public WorkspaceSyncDto changedSince(Long accountId, long since) {
        long from = Math.max(0, since);
        return new WorkspaceSyncDto(
                workspaces.findByAccountIdAndUpdatedAtGreaterThanOrderByUpdatedAtAsc(accountId, from)
                        .stream().map(WorkspaceDto::of).toList(),
                entries.findByAccountIdAndUpdatedAtGreaterThanOrderByUpdatedAtAsc(accountId, from)
                        .stream().map(WorkspaceEntryDto::of).toList());
    }

    // Create or update a workspace. An older edit than the stored one is ignored and the stored one is returned
    @Transactional
    public WorkspaceDto save(Long accountId, String clientId, WorkspaceRequest req) {
        String id = checkId(clientId);
        Workspace w = workspaces.findByAccountIdAndClientId(accountId, id).orElse(null);
        if (w == null) {
            if (workspaces.countByAccountId(accountId) >= MAX_WORKSPACES_PER_ACCOUNT) {
                throw new IllegalArgumentException("You have reached the limit of " + MAX_WORKSPACES_PER_ACCOUNT + " workspaces. Delete some to add more");
            }
            w = Workspace.builder().accountId(accountId).clientId(id).createdAt(req.createdAt()).build();
        } else if (w.getUpdatedAt() > req.updatedAt()) {
            return WorkspaceDto.of(w);
        }
        w.setName(req.name() == null ? "" : req.name());
        w.setCaseId(req.caseId());
        w.setCaseTitle(req.caseId() == null ? null : req.caseTitle());
        w.setUpdatedAt(req.updatedAt());
        w.setDeletedAt(null);
        return WorkspaceDto.of(workspaces.save(w));
    }

    // Delete a workspace and everything on it. "at" is when the app deleted it; ignored if it was edited after that
    @Transactional
    public WorkspaceDto delete(Long accountId, String clientId, long at) {
        String id = checkId(clientId);
        Workspace w = workspaces.findByAccountIdAndClientId(accountId, id).orElse(null);
        if (w == null) {
            w = Workspace.builder().accountId(accountId).clientId(id).name("")
                    .createdAt(at).updatedAt(at).deletedAt(at).build();
            return WorkspaceDto.of(workspaces.save(w));
        }
        if (w.getUpdatedAt() > at) return WorkspaceDto.of(w);
        w.setName("");
        w.setUpdatedAt(at);
        w.setDeletedAt(at);
        for (WorkspaceEntry e : entries.findByAccountIdAndWorkspaceIdAndDeletedAtIsNull(accountId, id)) {
            clear(e, at);
            entries.save(e);
        }
        return WorkspaceDto.of(workspaces.save(w));
    }

    // Create or update one canvas entry; same rules as a workspace
    @Transactional
    public WorkspaceEntryDto saveEntry(Long accountId, String clientId, WorkspaceEntryRequest req) {
        String id = checkId(clientId);
        String ws = checkId(req.workspaceId());
        boolean link = WorkspaceEntry.LINK.equals(req.kind());
        if (link && (blank(req.fromId()) || blank(req.toId()))) {
            throw new IllegalArgumentException("A link needs two ends");
        }
        WorkspaceEntry e = entries.findByAccountIdAndClientId(accountId, id).orElse(null);
        if (e == null) {
            if (entries.countByAccountIdAndWorkspaceId(accountId, ws) >= MAX_ENTRIES_PER_WORKSPACE) {
                throw new IllegalArgumentException("A workspace holds up to " + MAX_ENTRIES_PER_WORKSPACE + " items. Remove some to add more");
            }
            e = WorkspaceEntry.builder().accountId(accountId).clientId(id).createdAt(req.createdAt()).build();
        } else if (e.getUpdatedAt() > req.updatedAt()) {
            return WorkspaceEntryDto.of(e);
        }
        e.setWorkspaceId(ws);
        e.setKind(req.kind());
        e.setBody(req.body() == null ? "" : req.body());
        e.setColor(req.color());
        e.setX(req.x());
        e.setY(req.y());
        e.setW(req.w());
        e.setH(req.h());
        e.setZ(req.z());
        e.setDocId(req.docId());
        e.setDocName(req.docName());
        e.setPage(req.page());
        e.setRx(req.rx());
        e.setRy(req.ry());
        e.setRw(req.rw());
        e.setRh(req.rh());
        e.setImage(req.image() == null || req.image().isEmpty() ? null : req.image());
        e.setFromId(link ? req.fromId() : null);
        e.setToId(link ? req.toId() : null);
        e.setUpdatedAt(req.updatedAt());
        e.setDeletedAt(null);
        return WorkspaceEntryDto.of(entries.save(e));
    }

    // Delete one entry. Links that ended on it are removed by the app, which owns the layout
    @Transactional
    public WorkspaceEntryDto deleteEntry(Long accountId, String clientId, String workspaceId, long at) {
        String id = checkId(clientId);
        WorkspaceEntry e = entries.findByAccountIdAndClientId(accountId, id).orElse(null);
        if (e == null) {
            e = WorkspaceEntry.builder().accountId(accountId).clientId(id).workspaceId(checkId(workspaceId))
                    .kind(WorkspaceEntry.NOTE).body("").createdAt(at).updatedAt(at).deletedAt(at).build();
            return WorkspaceEntryDto.of(entries.save(e));
        }
        if (e.getUpdatedAt() > at) return WorkspaceEntryDto.of(e);
        clear(e, at);
        return WorkspaceEntryDto.of(entries.save(e));
    }

    private static void clear(WorkspaceEntry e, long at) {
        e.setBody("");
        e.setImage(null);
        e.setDocId(null);
        e.setDocName(null);
        e.setFromId(null);
        e.setToId(null);
        e.setUpdatedAt(at);
        e.setDeletedAt(at);
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static String checkId(String clientId) {
        if (blank(clientId) || clientId.length() > 64) {
            throw new IllegalArgumentException("Invalid workspace id");
        }
        return clientId;
    }
}
