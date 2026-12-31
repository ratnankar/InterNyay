package com.internyay.controller;

import com.internyay.dto.MiscApplicationDto;
import com.internyay.dto.MiscApplicationRequest;
import com.internyay.service.MiscApplicationService;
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
@RequestMapping("/api/misc-applications")
@RequiredArgsConstructor
public class MiscApplicationController {

    private final MiscApplicationService service;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<Page<MiscApplicationDto>> list(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String outcome,
            @RequestParam(required = false) Long caseId,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.list(auth.currentUserId(), status, outcome, caseId, search, page, Math.min(size, 100)));
    }

    @GetMapping("/by-client/{clientId}")
    public ResponseEntity<java.util.List<MiscApplicationDto>> forClient(@PathVariable Long clientId) {
        return ResponseEntity.ok(service.forClient(auth.currentUserId(), clientId));
    }

    @GetMapping("/counts")
    public ResponseEntity<Map<String, Long>> counts() {
        return ResponseEntity.ok(service.counts(auth.currentUserId()));
    }

    @GetMapping("/on")
    public ResponseEntity<java.util.List<MiscApplicationDto>> onDate(@RequestParam String date) {
        return ResponseEntity.ok(service.onDate(auth.currentUserId(), date));
    }

    @GetMapping("/hearing-counts")
    public ResponseEntity<Map<Long, Long>> hearingCounts() {
        return ResponseEntity.ok(service.hearingCounts(auth.currentUserId()));
    }

    @GetMapping("/hearing-dates")
    public ResponseEntity<Map<String, java.util.List<Long>>> hearingDates() {
        return ResponseEntity.ok(service.hearingDates(auth.currentUserId()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<MiscApplicationDto> get(@PathVariable Long id) {
        return ResponseEntity.ok(service.get(id, auth.currentUserId()));
    }

    @PostMapping
    public ResponseEntity<MiscApplicationDto> create(@Valid @RequestBody MiscApplicationRequest req) {
        return ResponseEntity.ok(service.create(req, auth.currentUserId()));
    }

    @PutMapping("/{id}")
    public ResponseEntity<MiscApplicationDto> update(@PathVariable Long id, @Valid @RequestBody MiscApplicationRequest req) {
        return ResponseEntity.ok(service.update(id, req, auth.currentUserId()));
    }

    @PutMapping("/{id}/dispose")
    public ResponseEntity<MiscApplicationDto> dispose(@PathVariable Long id,
                                                      @RequestBody(required = false) Map<String, String> body) {
        String day = body == null ? null : body.get("disposedOn");
        String outcome = body == null ? null : body.get("outcome");
        return ResponseEntity.ok(service.dispose(id, day, outcome, auth.currentUserId()));
    }

    @PutMapping("/{id}/link-case")
    public ResponseEntity<MiscApplicationDto> linkCase(@PathVariable Long id,
                                                       @RequestBody(required = false) Map<String, Long> body) {
        Long caseId = body == null ? null : body.get("caseId");
        return ResponseEntity.ok(service.linkCase(id, caseId, auth.currentUserId()));
    }

    @PutMapping("/{id}/reopen")
    public ResponseEntity<MiscApplicationDto> reopen(@PathVariable Long id) {
        return ResponseEntity.ok(service.reopen(id, auth.currentUserId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id, auth.currentUserId());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/hearings/{hearingId}")
    public ResponseEntity<MiscApplicationDto> updateHearing(@PathVariable Long id, @PathVariable Long hearingId,
                                                            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(service.updateHearing(id, hearingId, body == null ? null : body.get("date"), body == null ? null : body.get("note"), auth.currentUserId()));
    }

    @DeleteMapping("/{id}/hearings/{hearingId}")
    public ResponseEntity<MiscApplicationDto> deleteHearing(@PathVariable Long id, @PathVariable Long hearingId) {
        return ResponseEntity.ok(service.deleteHearing(id, hearingId, auth.currentUserId()));
    }

    @PostMapping(value = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MiscApplicationDto> uploadDocument(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) String name,
            @RequestParam String role) throws IOException {
        return ResponseEntity.ok(service.uploadDocument(id, file, name, role, auth.currentUserId()));
    }

    @DeleteMapping("/{id}/documents/{docId}")
    public ResponseEntity<MiscApplicationDto> removeDocument(@PathVariable Long id, @PathVariable String docId) {
        return ResponseEntity.ok(service.removeDocument(id, docId, auth.currentUserId()));
    }
}
