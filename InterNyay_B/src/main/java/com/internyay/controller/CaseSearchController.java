package com.internyay.controller;

import com.internyay.dto.CaseSearchQuery;
import com.internyay.scraper.DistrictPortalClient.Option;
import com.internyay.service.CaseSearchService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/case-search")
@RequiredArgsConstructor
public class CaseSearchController {

    public record Captcha(@NotBlank String captcha) {}

    private final CaseSearchService searches;
    private final AuthHelper auth;

    @GetMapping("/options")
    public ResponseEntity<List<Option>> options(@RequestParam String type,
                                                @RequestParam String state,
                                                @RequestParam(required = false) String district,
                                                @RequestParam(required = false) String complex,
                                                @RequestParam(required = false) String establishment,
                                                @RequestParam(required = false) String search) {
        return ResponseEntity.ok(searches.options(type, state, district, complex, establishment, search));
    }

    @PostMapping("/search")
    public ResponseEntity<CaseSearchService.Step> search(@Valid @RequestBody CaseSearchQuery query) {
        return ResponseEntity.ok(searches.start(auth.currentUserId(), query));
    }

    @PostMapping("/search/{sessionId}/answer")
    public ResponseEntity<CaseSearchService.Step> answer(@PathVariable String sessionId,
                                                         @Valid @RequestBody Captcha body) {
        return ResponseEntity.ok(searches.answer(auth.currentUserId(), sessionId, body.captcha()));
    }

    @PostMapping("/search/{sessionId}/refresh")
    public ResponseEntity<CaseSearchService.Step> refresh(@PathVariable String sessionId) {
        return ResponseEntity.ok(searches.refresh(auth.currentUserId(), sessionId));
    }
}
