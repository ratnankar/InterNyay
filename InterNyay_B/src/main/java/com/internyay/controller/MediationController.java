package com.internyay.controller;

import com.internyay.dto.MediationDisposeRequest;
import com.internyay.dto.MediationDto;
import com.internyay.dto.MediationEditRequest;
import com.internyay.dto.MediationHearingRequest;
import com.internyay.dto.MediationProceedRequest;
import com.internyay.dto.MediationRequest;
import com.internyay.service.MediationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/mediations")
@RequiredArgsConstructor
public class MediationController {

    private final MediationService service;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<Page<MediationDto>> list(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String outcome,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.list(auth.currentUserId(), status, outcome, search, page, Math.min(size, 100)));
    }

    @GetMapping("/counts")
    public ResponseEntity<Map<String, Long>> counts() {
        return ResponseEntity.ok(service.counts(auth.currentUserId()));
    }

    @GetMapping("/on")
    public ResponseEntity<java.util.List<MediationDto>> onDate(@RequestParam String date) {
        return ResponseEntity.ok(service.onDate(auth.currentUserId(), date));
    }

    @GetMapping("/{id}")
    public ResponseEntity<MediationDto> get(@PathVariable Long id) {
        return ResponseEntity.ok(service.get(id, auth.currentUserId()));
    }

    @PostMapping
    public ResponseEntity<MediationDto> create(@Valid @RequestBody MediationRequest req) {
        return ResponseEntity.ok(service.create(req, auth.currentUserId()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<MediationDto> update(@PathVariable Long id, @Valid @RequestBody MediationEditRequest req) {
        return ResponseEntity.ok(service.update(id, req, auth.currentUserId()));
    }

    @PutMapping("/{id}/proceed")
    public ResponseEntity<MediationDto> proceed(@PathVariable Long id, @Valid @RequestBody MediationProceedRequest req) {
        return ResponseEntity.ok(service.proceed(id, req, auth.currentUserId()));
    }

    @PutMapping("/{id}/hearings/{hearingId}")
    public ResponseEntity<MediationDto> updateHearing(@PathVariable Long id, @PathVariable Long hearingId,
                                                      @Valid @RequestBody MediationHearingRequest req) {
        return ResponseEntity.ok(service.updateHearing(id, hearingId, req, auth.currentUserId()));
    }

    @DeleteMapping("/{id}/hearings/{hearingId}")
    public ResponseEntity<MediationDto> deleteHearing(@PathVariable Long id, @PathVariable Long hearingId) {
        return ResponseEntity.ok(service.deleteHearing(id, hearingId, auth.currentUserId()));
    }

    @PutMapping("/{id}/dispose")
    public ResponseEntity<MediationDto> dispose(@PathVariable Long id, @RequestBody MediationDisposeRequest req) {
        return ResponseEntity.ok(service.dispose(id, req, auth.currentUserId()));
    }

    @PutMapping("/{id}/reopen")
    public ResponseEntity<MediationDto> reopen(@PathVariable Long id) {
        return ResponseEntity.ok(service.reopen(id, auth.currentUserId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id, auth.currentUserId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MediationDto> uploadDocument(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) String name) throws IOException {
        return ResponseEntity.ok(service.uploadDocument(id, file, name, auth.currentUserId()));
    }

    @DeleteMapping("/{id}/documents/{docId}")
    public ResponseEntity<MediationDto> removeDocument(@PathVariable Long id, @PathVariable String docId) {
        return ResponseEntity.ok(service.removeDocument(id, docId, auth.currentUserId()));
    }
}
