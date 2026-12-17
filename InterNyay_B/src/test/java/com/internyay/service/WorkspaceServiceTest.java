package com.internyay.service;

import com.internyay.dto.WorkspaceDto;
import com.internyay.dto.WorkspaceEntryDto;
import com.internyay.dto.WorkspaceEntryRequest;
import com.internyay.dto.WorkspaceRequest;
import com.internyay.entity.Workspace;
import com.internyay.entity.WorkspaceEntry;
import com.internyay.repository.WorkspaceEntryRepository;
import com.internyay.repository.WorkspaceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Workspaces: newest edit wins, deletions are kept as markers, everything is scoped to one account
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WorkspaceServiceTest {

    @Mock WorkspaceRepository workspaces;
    @Mock WorkspaceEntryRepository entries;
    private WorkspaceService service;

    @BeforeEach
    void setUp() {
        service = new WorkspaceService(workspaces, entries);
        when(workspaces.save(any(Workspace.class))).thenAnswer(i -> i.getArgument(0));
        when(entries.save(any(WorkspaceEntry.class))).thenAnswer(i -> i.getArgument(0));
    }

    private static WorkspaceRequest wsReq(String name, long updatedAt) {
        return new WorkspaceRequest(name, 7L, "State v. Rao", 1000L, updatedAt);
    }

    private static WorkspaceEntryRequest entryReq(String kind, String from, String to, long updatedAt) {
        return new WorkspaceEntryRequest("ws1", kind, "text", "yellow", 10, 20, 200, 80, 3,
                "doc1", "FIR", 2, 0.1, 0.2, 0.5, 0.1, null, from, to, 1000L, updatedAt);
    }

    @Test
    void createsANewWorkspace() {
        WorkspaceDto dto = service.save(1L, "ws1", wsReq("Bail brief", 2000L));
        assertThat(dto.id()).isEqualTo("ws1");
        assertThat(dto.name()).isEqualTo("Bail brief");
        assertThat(dto.caseTitle()).isEqualTo("State v. Rao");
        assertThat(dto.createdAt()).isEqualTo(1000L);
        assertThat(dto.deleted()).isFalse();
    }

    @Test
    void anOlderEditDoesNotOverwriteANewerWorkspace() {
        Workspace stored = Workspace.builder().accountId(1L).clientId("ws1").name("Newer").createdAt(1L).updatedAt(5000L).build();
        when(workspaces.findByAccountIdAndClientId(1L, "ws1")).thenReturn(Optional.of(stored));
        WorkspaceDto dto = service.save(1L, "ws1", wsReq("Older", 4000L));
        assertThat(dto.name()).isEqualTo("Newer");
        verify(workspaces, never()).save(any(Workspace.class));
    }

    @Test
    void aNewerEditBringsBackADeletedWorkspace() {
        Workspace stored = Workspace.builder().accountId(1L).clientId("ws1").name("").createdAt(1L).updatedAt(3000L).deletedAt(3000L).build();
        when(workspaces.findByAccountIdAndClientId(1L, "ws1")).thenReturn(Optional.of(stored));
        WorkspaceDto dto = service.save(1L, "ws1", wsReq("Back", 4000L));
        assertThat(dto.deleted()).isFalse();
        assertThat(dto.name()).isEqualTo("Back");
    }

    @Test
    void stopsAtTheWorkspaceLimit() {
        when(workspaces.countByAccountId(1L)).thenReturn(200L);
        assertThatThrownBy(() -> service.save(1L, "ws1", wsReq("x", 1L)))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("limit");
    }

    @Test
    void rejectsAnIdThatIsTooLong() {
        assertThatThrownBy(() -> service.save(1L, "x".repeat(65), wsReq("x", 1L)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void deletingAWorkspaceAlsoClearsItsEntries() {
        Workspace stored = Workspace.builder().accountId(1L).clientId("ws1").name("A").createdAt(1L).updatedAt(1000L).build();
        WorkspaceEntry e = WorkspaceEntry.builder().accountId(1L).workspaceId("ws1").clientId("e1").kind("excerpt")
                .body("secret").image("abc").createdAt(1L).updatedAt(1000L).build();
        when(workspaces.findByAccountIdAndClientId(1L, "ws1")).thenReturn(Optional.of(stored));
        when(entries.findByAccountIdAndWorkspaceIdAndDeletedAtIsNull(1L, "ws1")).thenReturn(List.of(e));
        WorkspaceDto dto = service.delete(1L, "ws1", 2000L);
        assertThat(dto.deleted()).isTrue();
        assertThat(e.getDeletedAt()).isEqualTo(2000L);
        assertThat(e.getBody()).isEmpty();
        assertThat(e.getImage()).isNull();
    }

    @Test
    void deletingAWorkspaceTheServerNeverSawLeavesAMarker() {
        WorkspaceDto dto = service.delete(1L, "ws9", 2000L);
        assertThat(dto.deleted()).isTrue();
        assertThat(dto.updatedAt()).isEqualTo(2000L);
    }

    @Test
    void aDeletionOlderThanTheLastEditIsIgnored() {
        Workspace stored = Workspace.builder().accountId(1L).clientId("ws1").name("Kept").createdAt(1L).updatedAt(5000L).build();
        when(workspaces.findByAccountIdAndClientId(1L, "ws1")).thenReturn(Optional.of(stored));
        WorkspaceDto dto = service.delete(1L, "ws1", 4000L);
        assertThat(dto.deleted()).isFalse();
        verify(workspaces, never()).save(any(Workspace.class));
    }

    @Test
    void savesAnExcerptWithItsSource() {
        WorkspaceEntryDto dto = service.saveEntry(1L, "e1", entryReq("excerpt", null, null, 2000L));
        assertThat(dto.kind()).isEqualTo("excerpt");
        assertThat(dto.docId()).isEqualTo("doc1");
        assertThat(dto.page()).isEqualTo(2);
        assertThat(dto.rw()).isEqualTo(0.5);
        assertThat(dto.workspaceId()).isEqualTo("ws1");
    }

    @Test
    void aLinkNeedsBothEnds() {
        assertThatThrownBy(() -> service.saveEntry(1L, "l1", entryReq("link", "a", null, 2000L)))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("two ends");
    }

    @Test
    void aLinkKeepsItsEndsAndOtherKindsDropThem() {
        assertThat(service.saveEntry(1L, "l1", entryReq("link", "a", "b", 2000L)).fromId()).isEqualTo("a");
        assertThat(service.saveEntry(1L, "n1", entryReq("note", "a", "b", 2000L)).fromId()).isNull();
    }

    @Test
    void savesAFreehandDrawingWithoutLinkEnds() {
        WorkspaceEntryDto dto = service.saveEntry(1L, "i1", entryReq("ink", "a", "b", 2000L));
        assertThat(dto.kind()).isEqualTo("ink");
        assertThat(dto.fromId()).isNull();
        assertThat(dto.toId()).isNull();
    }

    @Test
    void anOlderEntryEditIsIgnored() {
        WorkspaceEntry stored = WorkspaceEntry.builder().accountId(1L).workspaceId("ws1").clientId("e1").kind("note")
                .body("newer").createdAt(1L).updatedAt(5000L).build();
        when(entries.findByAccountIdAndClientId(1L, "e1")).thenReturn(Optional.of(stored));
        WorkspaceEntryDto dto = service.saveEntry(1L, "e1", entryReq("note", null, null, 4000L));
        assertThat(dto.body()).isEqualTo("newer");
        verify(entries, never()).save(any(WorkspaceEntry.class));
    }

    @Test
    void stopsAtTheEntryLimitOfAWorkspace() {
        when(entries.countByAccountIdAndWorkspaceId(1L, "ws1")).thenReturn(1000L);
        assertThatThrownBy(() -> service.saveEntry(1L, "e1", entryReq("note", null, null, 2000L)))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("up to");
    }

    @Test
    void deletingAnEntryEmptiesItAndKeepsAMarker() {
        WorkspaceEntry stored = WorkspaceEntry.builder().accountId(1L).workspaceId("ws1").clientId("e1").kind("excerpt")
                .body("text").image("abc").createdAt(1L).updatedAt(1000L).build();
        when(entries.findByAccountIdAndClientId(1L, "e1")).thenReturn(Optional.of(stored));
        WorkspaceEntryDto dto = service.deleteEntry(1L, "e1", "ws1", 2000L);
        assertThat(dto.deleted()).isTrue();
        assertThat(dto.body()).isEmpty();
        assertThat(dto.image()).isNull();
    }

    @Test
    void changesSinceListsBothKinds() {
        when(workspaces.findByAccountIdAndUpdatedAtGreaterThanOrderByUpdatedAtAsc(1L, 0L)).thenReturn(List.of(
                Workspace.builder().clientId("ws1").name("A").createdAt(1L).updatedAt(2L).build()));
        when(entries.findByAccountIdAndUpdatedAtGreaterThanOrderByUpdatedAtAsc(1L, 0L)).thenReturn(List.of(
                WorkspaceEntry.builder().clientId("e1").workspaceId("ws1").kind("note").body("b").createdAt(1L).updatedAt(2L).build()));
        var sync = service.changedSince(1L, -5L);
        assertThat(sync.workspaces()).hasSize(1);
        assertThat(sync.entries()).hasSize(1);
    }
}
