package com.internyay.controller;

import com.internyay.dto.*;
import com.internyay.service.PlanService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/plans")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminPlanController {

    private final PlanService plans;

    @GetMapping
    public ResponseEntity<List<PlanDto>> list() {
        return ResponseEntity.ok(plans.allPlans());
    }

    @GetMapping("/catalog")
    public ResponseEntity<java.util.Map<String, String>> catalog() {
        return ResponseEntity.ok(PlanService.CATALOG);
    }

    @PostMapping
    public ResponseEntity<PlanDto> create(@Valid @RequestBody PlanRequest req) {
        return ResponseEntity.ok(plans.create(req));
    }

    @PostMapping("/migrate")
    public ResponseEntity<PlanMigrateResult> migrate(@Valid @RequestBody PlanMigrateRequest req) {
        return ResponseEntity.ok(plans.migrateAll(req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @RequestParam(required = false) String moveTo) {
        plans.delete(id, moveTo);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<PlanDto> update(@PathVariable Long id, @Valid @RequestBody PlanRequest req) {
        return ResponseEntity.ok(plans.update(id, req));
    }
}
