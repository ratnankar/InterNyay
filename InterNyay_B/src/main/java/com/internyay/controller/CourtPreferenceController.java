package com.internyay.controller;

import com.internyay.dto.CourtPreferenceDto;
import com.internyay.dto.CourtPreferenceRequest;
import com.internyay.entity.User;
import com.internyay.service.CourtPreferenceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/court-preferences")
@RequiredArgsConstructor
public class CourtPreferenceController {

    private final CourtPreferenceService service;
    private final AuthHelper auth;

    @GetMapping
    public ResponseEntity<CourtPreferenceDto> get() {
        User me = auth.currentAccount();
        return ResponseEntity.ok(service.get(me, auth.currentUserId()));
    }

    @PutMapping
    public ResponseEntity<CourtPreferenceDto> save(@RequestBody CourtPreferenceRequest req) {
        return ResponseEntity.ok(service.save(auth.currentAccountId(), auth.currentUserId(), req.getCourtIds()));
    }
}
