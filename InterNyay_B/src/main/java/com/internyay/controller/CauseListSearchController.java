package com.internyay.controller;

import com.internyay.service.CauseListBrowseService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

// Cause list search for any signed-in user (read only)
@RestController
@RequestMapping("/api/cause-list")
@RequiredArgsConstructor
public class CauseListSearchController {

    public record Query(@NotBlank String district, @NotBlank String complex, @NotBlank String court,
                        @NotNull @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date, @NotBlank String kind) {}

    public record Captcha(@NotBlank String captcha) {}

    private final CauseListBrowseService lists;
    private final AuthHelper auth;

    @GetMapping("/districts")
    public ResponseEntity<List<CauseListBrowseService.District>> districts() {
        return ResponseEntity.ok(lists.districts());
    }

    @GetMapping("/complexes")
    public ResponseEntity<List<CauseListBrowseService.Choice>> complexes(@RequestParam String district) {
        return ResponseEntity.ok(lists.complexes(district));
    }

    @GetMapping("/courts")
    public ResponseEntity<List<CauseListBrowseService.Choice>> courts(@RequestParam String district,
                                                                      @RequestParam String complex) {
        return ResponseEntity.ok(lists.courts(district, complex));
    }

    @GetMapping("/prepare")
    public ResponseEntity<Void> prepare(@RequestParam String district) {
        lists.warmUp(district);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/search/{sessionId}/rest")
    public ResponseEntity<CauseListBrowseService.Step> rest(@PathVariable String sessionId) {
        return ResponseEntity.ok(lists.rest(auth.currentUserId(), sessionId));
    }

    @PostMapping("/search")
    public ResponseEntity<CauseListBrowseService.Step> search(@Valid @RequestBody Query q) {
        return ResponseEntity.ok(lists.start(auth.currentUserId(), q.district(), q.complex(), q.court(), q.date(), q.kind()));
    }

    @PostMapping("/search/{sessionId}/answer")
    public ResponseEntity<CauseListBrowseService.Step> answer(@PathVariable String sessionId,
                                                              @Valid @RequestBody Captcha body) {
        return ResponseEntity.ok(lists.answer(auth.currentUserId(), sessionId, body.captcha()));
    }

    @PostMapping("/search/{sessionId}/refresh")
    public ResponseEntity<CauseListBrowseService.Step> refresh(@PathVariable String sessionId) {
        return ResponseEntity.ok(lists.refresh(auth.currentUserId(), sessionId));
    }
}
