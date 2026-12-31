package com.internyay.service;

import com.internyay.entity.DistrictPdf;
import com.internyay.entity.RosterSection;
import com.internyay.repository.DistrictPdfRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.List;
import java.util.NoSuchElementException;

@Service
@RequiredArgsConstructor
public class DistrictPdfService {

    private final CourtService courtService;

    private final DistrictPdfRepository repo;
    private final PdfStorageService pdfStorage;

    public List<DistrictPdf> list(String section) {
        if (section == null || section.isBlank()) {
            return repo.findAllByOrderBySectionAscCourtAscDistrictAsc();
        }
        return repo.findBySectionOrderByCourtAscDistrictAsc(RosterSection.parse(section));
    }

    public DistrictPdf get(String section, String district) {
        RosterSection sec = RosterSection.parse(section);
        String canonicalDistrict = courtService.requireDistrict(district);

        return repo.findBySectionAndDistrict(sec, canonicalDistrict)
                .orElseThrow(() -> new NoSuchElementException("No PDF has been uploaded for " + canonicalDistrict));
    }

    public InputStream pdf(String section, String district) {
        return pdfStorage.open(get(section, district).getPdfStorageKey());
    }

    public DistrictPdf save(String section, String district, MultipartFile file) throws IOException {
        RosterSection sec = RosterSection.parse(section);
        String canonicalDistrict = courtService.requireDistrict(district);
        String court = courtService.courtOf(canonicalDistrict).orElseThrow();

        PdfStorageService.StoredPdf stored = pdfStorage.store(file);

        DistrictPdf entry = repo.findBySectionAndDistrict(sec, canonicalDistrict).orElse(null);
        String oldStorageKey = null;

        if (entry == null) {
            entry = new DistrictPdf();
            entry.setSection(sec);
            entry.setCourt(court);
            entry.setDistrict(canonicalDistrict);
            entry.setCreatedAt(LocalDateTime.now());
        } else {
            oldStorageKey = entry.getPdfStorageKey();
            entry.setUpdatedAt(LocalDateTime.now());
        }

        entry.setPdfStorageKey(stored.storageKey());
        entry.setPdfFileName(stored.fileName());
        entry.setPdfSizeBytes(stored.sizeBytes());

        DistrictPdf saved;
        try {
            saved = repo.save(entry);
        } catch (RuntimeException e) {
            pdfStorage.delete(stored.storageKey());
            throw e;
        }
        release(oldStorageKey);
        return saved;
    }

    public void delete(String section, String district) {
        DistrictPdf entry = get(section, district);
        String storageKey = entry.getPdfStorageKey();
        repo.delete(entry);
        release(storageKey);
    }

    private void release(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) return;
        if (repo.countByPdfStorageKey(storageKey) == 0) {
            pdfStorage.delete(storageKey);
        }
    }
}
