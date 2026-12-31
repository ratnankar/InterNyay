package com.internyay.controller;

import com.internyay.dto.PoliceDirectoryDto;
import com.internyay.dto.PoliceRequests;
import com.internyay.service.PoliceDirectoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/quick-access/police")
@RequiredArgsConstructor
public class PoliceDirectoryController {

    private final PoliceDirectoryService service;

    @GetMapping("/directory")
    public ResponseEntity<PoliceDirectoryDto> directory() {
        return ResponseEntity.ok(service.directory());
    }

    @PostMapping("/districts")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> createDistrict(@Valid @RequestBody PoliceRequests.DistrictRequest req) {
        return ResponseEntity.ok(service.createDistrict(req));
    }

    @PutMapping("/districts/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> updateDistrict(@PathVariable Long id,
                                                             @Valid @RequestBody PoliceRequests.DistrictRequest req) {
        return ResponseEntity.ok(service.updateDistrict(id, req));
    }

    @DeleteMapping("/districts/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> deleteDistrict(@PathVariable Long id) {
        return ResponseEntity.ok(service.deleteDistrict(id));
    }

    @PostMapping("/sub-divisions")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> createSubDivision(@Valid @RequestBody PoliceRequests.SubDivisionRequest req) {
        return ResponseEntity.ok(service.createSubDivision(req));
    }

    @PutMapping("/sub-divisions/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> updateSubDivision(@PathVariable Long id,
                                                                @Valid @RequestBody PoliceRequests.SubDivisionRequest req) {
        return ResponseEntity.ok(service.updateSubDivision(id, req));
    }

    @DeleteMapping("/sub-divisions/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> deleteSubDivision(@PathVariable Long id) {
        return ResponseEntity.ok(service.deleteSubDivision(id));
    }

    @PostMapping("/stations")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> createStation(@Valid @RequestBody PoliceRequests.StationRequest req) {
        return ResponseEntity.ok(service.createStation(req));
    }

    @PutMapping("/stations/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> updateStation(@PathVariable Long id,
                                                            @Valid @RequestBody PoliceRequests.StationRequest req) {
        return ResponseEntity.ok(service.updateStation(id, req));
    }

    @DeleteMapping("/stations/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> deleteStation(@PathVariable Long id) {
        return ResponseEntity.ok(service.deleteStation(id));
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<PoliceDirectoryDto> updateSettings(@Valid @RequestBody PoliceRequests.SettingsRequest req) {
        return ResponseEntity.ok(service.updateSettings(req));
    }
}
