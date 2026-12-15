package com.internyay.controller;

import com.internyay.dto.*;
import com.internyay.service.WorkspaceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

// Workspaces of the InterNyay Scan app. They belong to the signed-in account itself (an associate does not see the
// advocate's workspaces and the other way round)
@RestController
@RequestMapping("/api/workspaces")
@RequiredArgsConstructor
public class WorkspaceController {

    private final WorkspaceService service;
    private final AuthHelper auth;

    // Workspaces and entries changed after "since" (epoch milliseconds; leave out for everything)
    @GetMapping
    public ResponseEntity<WorkspaceSyncDto> list(@RequestParam(defaultValue = "0") long since) {
        return ResponseEntity.ok(service.changedSince(auth.currentAccountId(), since));
    }

    @PutMapping("/{id}")
    public ResponseEntity<WorkspaceDto> save(@PathVariable String id, @Valid @RequestBody WorkspaceRequest req) {
        return ResponseEntity.ok(service.save(auth.currentAccountId(), id, req));
    }

    // "at" is the time of deletion in epoch milliseconds, now when left out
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
