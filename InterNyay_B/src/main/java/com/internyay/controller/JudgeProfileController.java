package com.internyay.controller;

import com.internyay.dto.JudgeProfileDto;
import com.internyay.dto.JudgeProfileRequest;
import com.internyay.service.JudgeProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/quick-access/judge-profiles")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class JudgeProfileController {

    private final JudgeProfileService profileService;

    @GetMapping
    public ResponseEntity<List<JudgeProfileDto>> list() {
        return ResponseEntity.ok(profileService.list());
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<JudgeProfileDto> create(@Valid @ModelAttribute JudgeProfileRequest req) {
        return ResponseEntity.ok(profileService.toDto(profileService.create(req)));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<JudgeProfileDto> update(@PathVariable Long id, @Valid @ModelAttribute JudgeProfileRequest req) {
        return ResponseEntity.ok(profileService.toDto(profileService.update(id, req)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        profileService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
