package com.internyay.controller;

import com.internyay.dto.AppPreferenceDto;
import com.internyay.dto.AppPreferenceRequest;
import com.internyay.service.AppPreferenceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/app-preferences")
@RequiredArgsConstructor
public class AppPreferenceController {

    private final AppPreferenceService service;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<AppPreferenceDto> get() {
        return ResponseEntity.ok(service.get(auth.currentAccountId()));
    }

    @PutMapping
    public ResponseEntity<AppPreferenceDto> save(@Valid @RequestBody AppPreferenceRequest req) {
        return ResponseEntity.ok(service.save(auth.currentAccountId(), req));
    }
}
