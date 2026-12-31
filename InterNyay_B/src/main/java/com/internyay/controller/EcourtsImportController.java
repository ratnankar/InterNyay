package com.internyay.controller;

import com.internyay.dto.EcourtsImportDto;
import com.internyay.dto.EcourtsImportRequest;
import com.internyay.service.EcourtsImportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ecourts-import")
@RequiredArgsConstructor
public class EcourtsImportController {

    private final EcourtsImportService service;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<EcourtsImportDto> get() {
        return ResponseEntity.ok(service.get(auth.currentAccountId()));
    }

    @PutMapping
    public ResponseEntity<EcourtsImportDto> save(@Valid @RequestBody EcourtsImportRequest req) {
        return ResponseEntity.ok(service.save(auth.currentAccountId(), req));
    }

    @DeleteMapping
    public ResponseEntity<Void> clear() {
        service.clear(auth.currentAccountId());
        return ResponseEntity.noContent().build();
    }
}
