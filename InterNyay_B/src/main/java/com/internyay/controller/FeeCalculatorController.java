package com.internyay.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.internyay.service.FeeCalculatorService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class FeeCalculatorController {

    private final FeeCalculatorService service;

    @GetMapping("/api/fee-calculator/config")
    public ResponseEntity<Map<String, Object>> read() {
        return ResponseEntity.ok(wrap(service.current()));
    }

    @GetMapping("/api/admin/fee-calculator")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> adminRead() {
        return ResponseEntity.ok(wrap(service.current()));
    }

    @PutMapping("/api/admin/fee-calculator")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> save(@RequestBody JsonNode body) {
        return ResponseEntity.ok(wrap(service.save(body)));
    }

    @PostMapping("/api/admin/fee-calculator/reset")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> reset() {
        return ResponseEntity.ok(wrap(service.reset()));
    }

    private static Map<String, Object> wrap(JsonNode cfg) {
        Map<String, Object> m = new HashMap<>();
        m.put("config", cfg);
        return m;
    }
}
