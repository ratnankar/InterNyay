package com.internyay.controller;

import com.internyay.dto.*;
import com.internyay.service.WorkspaceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/workspaces")
@RequiredArgsConstructor
public class WorkspaceController {

    private final WorkspaceService service;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<WorkspaceSyncDto> list(@RequestParam(defaultValue = "0") long since) {
        return ResponseEntity.ok(service.changedSince(auth.currentAccountId(), since));
    }

    @PutMapping("/{id}")
    public ResponseEntity<WorkspaceDto> save(@PathVariable String id, @Valid @RequestBody WorkspaceRequest req) {
        return ResponseEntity.ok(service.save(auth.currentAccountId(), id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<WorkspaceDto> delete(@PathVariable String id, @RequestParam(required = false) Long at) {
        return ResponseEntity.ok(service.delete(auth.currentAccountId(), id, at != null ? at : System.currentTimeMillis()));
    }

    @PutMapping("/entries/{id}")
    public ResponseEntity<WorkspaceEntryDto> saveEntry(@PathVariable String id, @Valid @RequestBody WorkspaceEntryRequest req) {
        return ResponseEntity.ok(service.saveEntry(auth.currentAccountId(), id, req));
    }

    @DeleteMapping("/entries/{id}")
    public ResponseEntity<WorkspaceEntryDto> deleteEntry(@PathVariable String id, @RequestParam String workspaceId,
                                                         @RequestParam(required = false) Long at) {
        return ResponseEntity.ok(service.deleteEntry(auth.currentAccountId(), id, workspaceId,
                at != null ? at : System.currentTimeMillis()));
    }
}
