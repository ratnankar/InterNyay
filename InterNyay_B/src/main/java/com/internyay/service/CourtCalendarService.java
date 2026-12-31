package com.internyay.service;

import com.internyay.entity.CourtCalendar;
import com.internyay.repository.CourtCalendarRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@Service
@RequiredArgsConstructor
public class CourtCalendarService {

    private final CourtCalendarRepository repository;
    private final StoredPdfFiles files;

    public CourtCalendar uploadCalendar(
            Integer year,
            MultipartFile file) throws IOException {

        if (file.isEmpty()) {
            throw new RuntimeException("Calendar PDF is empty");
        }

        if (!"application/pdf".equalsIgnoreCase(file.getContentType())) {
            throw new RuntimeException("Only PDF files are allowed");
        }

        CourtCalendar calendar = repository
                .findByYear(year)
                .orElse(new CourtCalendar());

        String oldKey = calendar.getStorageKey();
        String newKey = files.save("court-calendars", file);

        calendar.setYear(year);
        calendar.setFileName(file.getOriginalFilename());
        calendar.setStorageKey(newKey);

        CourtCalendar saved;
        try {
            saved = repository.save(calendar);
        } catch (RuntimeException e) {
            files.delete(newKey);
            throw e;
        }

        files.delete(oldKey);
        return saved;
    }

    public CourtCalendar getCalendar(Integer year) {

        return repository.findByYear(year)
                .orElseThrow(() ->
                        new RuntimeException(
                                "Court calendar not found for year: " + year
                        )
                );
    }

    public java.io.InputStream openPdf(CourtCalendar calendar) {
        return files.open(calendar.getStorageKey());
    }

    public java.util.List<CourtCalendar> listAll() {
        return repository.findAllByOrderByYearDesc();
    }

    public void deleteCalendar(Integer year) {
        CourtCalendar calendar = getCalendar(year);
        repository.delete(calendar);
        files.delete(calendar.getStorageKey());
    }
}
