package com.internyay.controller;

import com.internyay.scheduler.SchedulerRegistry;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/schedulers")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminSchedulerController {

    private final SchedulerRegistry registry;

    @Data
    public static class UpdateRequest {
        @NotBlank public String cron;
        public List<String> extraCrons;
        public List<String> extraTargets;
        public boolean enabled = true;
        public String target;
    }

    @Data
    public static class RunRequest {
        public String target;
    }

    @GetMapping
    public ResponseEntity<List<SchedulerRegistry.JobView>> list() {
        return ResponseEntity.ok(registry.list());
    }

    @PutMapping("/{key}")
    public ResponseEntity<SchedulerRegistry.JobView> update(@PathVariable String key,
                                                            @RequestBody UpdateRequest req) {
        return ResponseEntity.ok(registry.update(key, req.getCron(), req.getExtraCrons(), req.getExtraTargets(), req.isEnabled(), req.getTarget()));
    }

    @PostMapping("/{key}/run")
    public ResponseEntity<Void> run(@PathVariable String key, @RequestBody(required = false) RunRequest req) {
        registry.runNow(key, req == null ? null : req.getTarget());
        return ResponseEntity.accepted().build();
    }
}
