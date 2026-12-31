package com.internyay.controller;

import com.internyay.dto.CourtNoLogDto;
import com.internyay.dto.CourtNoRecordDto;
import com.internyay.dto.CourtNoRecordRequest;
import com.internyay.dto.JudgeChangeRequest;
import com.internyay.dto.JudgeCourtNoDto;
import com.internyay.dto.JudgeDto;
import com.internyay.dto.JudgeRefDto;
import com.internyay.dto.JudgeRequest;
import com.internyay.service.JudgeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/quick-access/judges-list")
@RequiredArgsConstructor
public class JudgeController {

    private final JudgeService judgeService;

    @GetMapping
    public ResponseEntity<List<JudgeDto>> list(
            @RequestParam(required = false) String court,
            @RequestParam(required = false) String district,
            @RequestParam(defaultValue = "false") boolean includeHistory) {

        return ResponseEntity.ok(
                judgeService.toDtos(judgeService.list(court, district), includeHistory));
    }

    @GetMapping("/search")
    public ResponseEntity<List<JudgeRefDto>> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String court,
            @RequestParam(required = false) String district,
            @RequestParam(defaultValue = "20") int limit) {

        return ResponseEntity.ok(
                judgeService.search(q, court, district, limit).stream().map(JudgeRefDto::from).toList());
    }

    @GetMapping("/court-numbers")
    public ResponseEntity<List<JudgeCourtNoDto>> courtNumbers(
            @RequestParam(required = false) String court,
            @RequestParam(required = false) String district) {

        return ResponseEntity.ok(judgeService.courtNumbers(court, district));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<JudgeDto> create(@Valid @ModelAttribute JudgeRequest req) {
        return ResponseEntity.ok(judgeService.toDto(judgeService.create(req)));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<JudgeDto> update(@PathVariable Long id,
                                           @Valid @ModelAttribute JudgeRequest req) {
        return ResponseEntity.ok(judgeService.toDto(judgeService.update(id, req)));
    }

    @PostMapping("/{id}/change-judge")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<JudgeDto> changeJudge(@PathVariable Long id,
                                                  @Valid @RequestBody JudgeChangeRequest req) {
        return ResponseEntity.ok(judgeService.toDto(judgeService.changeJudge(id, req)));
    }

    @GetMapping("/court-no-log")
    public ResponseEntity<List<CourtNoLogDto>> courtNoLog(
            @RequestParam(required = false) String court,
            @RequestParam(required = false) String district) {

        return ResponseEntity.ok(judgeService.courtNoLog(court, district));
    }

    @PostMapping("/{id}/court-numbers")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<CourtNoRecordDto>> addCourtNo(@PathVariable Long id,
                                                             @Valid @RequestBody CourtNoRecordRequest req) {
        return ResponseEntity.ok(judgeService.addPastCourtNo(id, req));
    }

    @PutMapping("/{id}/court-numbers/{recordId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<CourtNoRecordDto>> updateCourtNo(@PathVariable Long id,
                                                                @PathVariable Long recordId,
                                                                @Valid @RequestBody CourtNoRecordRequest req) {
        return ResponseEntity.ok(judgeService.updateCourtNo(id, recordId, req));
    }

    @DeleteMapping("/{id}/court-numbers/{recordId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<CourtNoRecordDto>> deleteCourtNo(@PathVariable Long id,
                                                                @PathVariable Long recordId) {
        return ResponseEntity.ok(judgeService.deleteCourtNo(id, recordId));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        judgeService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
