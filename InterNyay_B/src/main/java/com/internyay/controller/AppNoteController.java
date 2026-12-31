package com.internyay.controller;

import com.internyay.dto.AppNoteDto;
import com.internyay.dto.AppNoteRequest;
import com.internyay.dto.AppNoteSyncDto;
import com.internyay.service.AppNoteService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notes")
@RequiredArgsConstructor
public class AppNoteController {

    private final AppNoteService service;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<AppNoteSyncDto> list(@RequestParam(defaultValue = "0") long since) {
        return ResponseEntity.ok(new AppNoteSyncDto(service.changedSince(auth.currentAccountId(), since)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AppNoteDto> save(@PathVariable String id, @Valid @RequestBody AppNoteRequest req) {
        return ResponseEntity.ok(service.save(auth.currentAccountId(), id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<AppNoteDto> delete(@PathVariable String id, @RequestParam(required = false) Long at) {
        return ResponseEntity.ok(service.delete(auth.currentAccountId(), id, at != null ? at : System.currentTimeMillis()));
    }
}
