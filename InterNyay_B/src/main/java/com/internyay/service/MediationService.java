package com.internyay.service;

import com.internyay.dto.DocumentDto;
import com.internyay.dto.MediationDisposeRequest;
import com.internyay.dto.MediationDto;
import com.internyay.dto.MediationEditRequest;
import com.internyay.dto.MediationHearingDto;
import com.internyay.dto.MediationHearingRequest;
import com.internyay.dto.MediationProceedRequest;
import com.internyay.dto.MediationRequest;
import com.internyay.entity.Case;
import com.internyay.entity.DocumentMeta;
import com.internyay.entity.Mediation;
import com.internyay.entity.MediationHearing;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.MediationHearingRepository;
import com.internyay.repository.MediationRepository;
import com.internyay.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MediationService {

    static final String DOCUMENT_TYPE = "Mediation Document";

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final int NAME_MAX = 255;
    private static final int NOTE_MAX = 2000;

    private final MediationRepository repo;
    private final MediationHearingRepository hearingRepo;
    private final CaseRepository caseRepo;
    private final UserRepository userRepo;
    private final DocumentService documentService;

    @Transactional(readOnly = true)
    public Page<MediationDto> list(Long userId, String status, String outcome, String search, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending().and(Sort.by("id").descending()));
        Page<Mediation> rows = repo.findByFilters(userId, clean(status), outcomeOf(outcome), clean(search), pageable);
        return rows.map(withDetails(rows.getContent()));
    }

    @Transactional(readOnly = true)
    public Map<String, Long> counts(Long userId) {
        long pending = 0, settled = 0, failed = 0;
        for (Object[] row : repo.countByStatus(userId)) {
            String status = (String) row[0];
            String outcome = (String) row[1];
            long n = ((Number) row[2]).longValue();
            if (Mediation.DISPOSED_OFF.equals(status)) {
                if (Mediation.SETTLED.equals(outcome)) settled += n;
                else if (Mediation.FAILED.equals(outcome)) failed += n;
            } else {
                pending += n;
            }
        }
        Map<String, Long> out = new LinkedHashMap<>();
        out.put("all", pending + settled + failed);
        out.put("pending", pending);
        out.put("settled", settled);
        out.put("failed", failed);
        return out;
    }

    @Transactional(readOnly = true)
    public List<MediationDto> onDate(Long userId, String date) {
        LocalDate day = parseDate(date, "Date");
        if (day == null) throw new IllegalArgumentException("Date is needed");
        List<Mediation> rows = repo.findOnDate(userId, day);
        return rows.stream().map(withDetails(rows)).toList();
    }

    @Transactional(readOnly = true)
    public MediationDto get(Long id, Long userId) {
        return toDto(findOwned(id, userId).getId());
    }

    @Transactional
    public MediationDto create(MediationRequest req, Long userId) {
        String title = clean(req.title());
        if (title == null) throw new IllegalArgumentException("Enter the mediation title");

        LocalDate date = parseDate(req.hearingDate(), "Mediation date");
        if (date == null) throw new IllegalArgumentException("Choose the mediation date");

        LocalTime time = parseTime(req.hearingTime());
        if (time == null) throw new IllegalArgumentException("Choose the mediation time");

        Case legalCase = req.caseId() == null ? null : linkableCase(req.caseId(), userId);

        Mediation saved = repo.save(Mediation.builder()
                .legalCase(legalCase)
                .user(userRepo.getReferenceById(userId))
                .title(title)
                .hearingDate(date)
                .hearingTime(time)
                .status(Mediation.PENDING)
                .build());

        hearingRepo.save(MediationHearing.builder()
                .mediationId(saved.getId())
                .hearingDate(date)
                .hearingTime(time)
                .build());

        return toDto(saved.getId());
    }

    @Transactional
    public MediationDto update(Long id, MediationEditRequest req, Long userId) {
        Mediation m = findOwned(id, userId);

        String title = clean(req.title());
        if (title == null) throw new IllegalArgumentException("Enter the mediation title");

        m.setTitle(title);
        m.setLegalCase(req.caseId() == null ? null : linkableCase(req.caseId(), userId));
        repo.save(m);
        return toDto(m.getId());
    }

    @Transactional
    public MediationDto proceed(Long id, MediationProceedRequest req, Long userId) {
        Mediation m = findOwned(id, userId);
        assertPending(m);

        String mediator = limited(req.mediatorName(), NAME_MAX, "The mediator name is too long");
        String note = limited(req.note(), NOTE_MAX, "The note is too long");
        LocalDate nextDate = parseDate(req.nextDate(), "Next date");
        LocalTime nextTime = parseTime(req.nextTime());

        if (mediator == null && note == null && nextDate == null) {
            throw new IllegalArgumentException("Enter the mediator name, the next date or a note");
        }
        if (nextDate != null && nextTime == null) throw new IllegalArgumentException("Choose the time of the next mediation");
        if (nextDate == null && nextTime != null) throw new IllegalArgumentException("Choose the date of the next mediation");

        LocalDate held = m.getHearingDate();
        if (held == null && nextDate == null) throw new IllegalArgumentException("Choose the date of the next mediation");

        if (held != null) {
            if (held.isAfter(LocalDate.now(IST))) {
                throw new IllegalArgumentException("This can be filled in once the mediation date has come");
            }
            if (nextDate != null && !nextDate.isAfter(held)) {
                throw new IllegalArgumentException("The next date must be after the mediation date");
            }

            MediationHearing session = hearingRepo.findByMediationIdAndHearingDate(m.getId(), held)
                    .orElseGet(() -> MediationHearing.builder()
                            .mediationId(m.getId())
                            .hearingDate(held)
                            .hearingTime(m.getHearingTime())
                            .build());
            if (mediator != null) session.setMediatorName(mediator);
            if (note != null) session.setNote(note);
            hearingRepo.save(session);
        }

        if (nextDate != null) {
            if (hearingRepo.existsByMediationIdAndHearingDate(m.getId(), nextDate)) {
                throw new IllegalArgumentException("This mediation already has a hearing on that date");
            }
            hearingRepo.save(MediationHearing.builder()
                    .mediationId(m.getId())
                    .hearingDate(nextDate)
                    .hearingTime(nextTime)
                    .build());
        }

        m.setHearingDate(nextDate);
        m.setHearingTime(nextTime);
        repo.save(m);
        return toDto(m.getId());
    }

    @Transactional
    public MediationDto updateHearing(Long id, Long hearingId, MediationHearingRequest req, Long userId) {
        Mediation m = findOwned(id, userId);
        MediationHearing h = ownedHearing(m, hearingId);

        LocalDate date = parseDate(req.date(), "Hearing date");
        if (date == null) throw new IllegalArgumentException("A hearing needs a date");
        LocalTime time = parseTime(req.time());
        if (time == null) throw new IllegalArgumentException("A hearing needs a time");

        String mediator = limited(req.mediatorName(), NAME_MAX, "The mediator name is too long");
        String note = limited(req.note(), NOTE_MAX, "The note is too long");

        if (!date.equals(h.getHearingDate()) && hearingRepo.existsByMediationIdAndHearingDate(m.getId(), date)) {
            throw new IllegalArgumentException("This mediation already has a hearing on that date");
        }

        boolean wasCurrent = h.getHearingDate().equals(m.getHearingDate());

        h.setHearingDate(date);
        h.setHearingTime(time);
        h.setMediatorName(mediator);
        h.setNote(note);
        hearingRepo.save(h);

        if (wasCurrent) {
            m.setHearingDate(date);
            m.setHearingTime(time);
            repo.save(m);
        }
        return toDto(m.getId());
    }

    @Transactional
    public MediationDto deleteHearing(Long id, Long hearingId, Long userId) {
        Mediation m = findOwned(id, userId);
        MediationHearing h = ownedHearing(m, hearingId);

        boolean wasCurrent = h.getHearingDate().equals(m.getHearingDate());
        hearingRepo.delete(h);

        if (wasCurrent) {
            m.setHearingDate(null);
            m.setHearingTime(null);
            repo.save(m);
        }
        return toDto(m.getId());
    }

    @Transactional
    public MediationDto dispose(Long id, MediationDisposeRequest req, Long userId) {
        Mediation m = findOwned(id, userId);
        assertPending(m);

        String outcome = outcomeOf(req == null ? null : req.outcome());
        if (outcome == null) throw new IllegalArgumentException("Choose whether the mediation was settled or failed");

        LocalDate day = parseDate(req.disposedOn(), "Disposal date");

        m.setStatus(Mediation.DISPOSED_OFF);
        m.setDisposalOutcome(outcome);
        m.setDisposedOn(day == null ? LocalDate.now(IST) : day);
        repo.save(m);
        return toDto(m.getId());
    }

    @Transactional
    public MediationDto reopen(Long id, Long userId) {
        Mediation m = findOwned(id, userId);
        m.setStatus(Mediation.PENDING);
        m.setDisposalOutcome(null);
        m.setDisposedOn(null);
        repo.save(m);
        return toDto(m.getId());
    }

    @Transactional
    public void delete(Long id, Long userId) {
        Mediation m = findOwned(id, userId);
        documentService.deleteAllForMediation(m.getId());
        repo.delete(m);
    }

    @Transactional
    public MediationDto uploadDocument(Long id, MultipartFile file, String name, Long userId) throws IOException {
        Mediation m = findOwned(id, userId);

        String label = clean(name);
        if (label == null) {
            String original = file == null ? null : clean(file.getOriginalFilename());
            label = original == null ? m.getTitle() : original;
        }

        documentService.storeForMediation(file, label, DOCUMENT_TYPE, m.getId(), userId);
        return toDto(m.getId());
    }

    @Transactional
    public MediationDto removeDocument(Long id, String docId, Long userId) {
        Mediation m = findOwned(id, userId);
        DocumentMeta meta = documentService.getMeta(docId);

        if (!m.getId().equals(meta.getMediationId())) throw new NoSuchElementException("Document not found");

        documentService.delete(docId, userId);
        return toDto(m.getId());
    }

    private Function<Mediation, MediationDto> withDetails(List<Mediation> rows) {
        List<Long> ids = rows.stream().map(Mediation::getId).toList();
        Map<Long, List<MediationHearingDto>> hearings = hearingsOf(ids);
        Map<Long, List<DocumentDto>> documents = documentService.mapByMediationIds(ids);
        return m -> MediationDto.from(m, hearings.getOrDefault(m.getId(), List.of()), documents.getOrDefault(m.getId(), List.of()));
    }

    private Map<Long, List<MediationHearingDto>> hearingsOf(List<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        return hearingRepo.findByMediationIdInOrderByHearingDateDesc(ids).stream()
                .collect(Collectors.groupingBy(MediationHearing::getMediationId,
                        Collectors.mapping(h -> MediationHearingDto.builder()
                                        .id(h.getId())
                                        .date(h.getHearingDate().toString())
                                        .time(MediationDto.formatTime(h.getHearingTime()))
                                        .mediatorName(h.getMediatorName())
                                        .note(h.getNote())
                                        .build(),
                                Collectors.toList())));
    }

    private MediationDto toDto(Long id) {
        Mediation full = repo.findWithCaseById(id).orElseThrow(() -> new NoSuchElementException("Mediation not found"));
        return MediationDto.from(full,
                hearingsOf(List.of(id)).getOrDefault(id, List.of()),
                documentService.listForOwnedMediation(id));
    }

    private Mediation findOwned(Long id, Long userId) {
        Mediation m = repo.findWithCaseById(id).orElseThrow(() -> new NoSuchElementException("Mediation not found"));
        if (!m.getUser().getId().equals(userId)) throw new NoSuchElementException("Mediation not found");
        return m;
    }

    private MediationHearing ownedHearing(Mediation m, Long hearingId) {
        MediationHearing h = hearingRepo.findById(hearingId)
                .orElseThrow(() -> new NoSuchElementException("Hearing not found"));
        if (!h.getMediationId().equals(m.getId())) throw new NoSuchElementException("Hearing not found");
        return h;
    }

    private Case linkableCase(Long caseId, Long userId) {
        Case c = caseRepo.findById(caseId).orElseThrow(() -> new NoSuchElementException("Case not found"));
        if (c.getUser() == null || !c.getUser().getId().equals(userId)) throw new NoSuchElementException("Case not found");
        if (c.isMiscPortal()) throw new IllegalArgumentException("Choose a case");
        return c;
    }

    private static void assertPending(Mediation m) {
        if (!Mediation.PENDING.equals(m.getStatus())) {
            throw new IllegalArgumentException("This mediation is already disposed off. Reopen it to make changes");
        }
    }

    private static LocalDate parseDate(String text, String label) {
        if (text == null || text.isBlank()) return null;
        try {
            return LocalDate.parse(text.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException(label + " is not a valid date");
        }
    }

    private static LocalTime parseTime(String text) {
        if (text == null || text.isBlank()) return null;
        try {
            return LocalTime.parse(text.trim()).withSecond(0).withNano(0);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Time is not valid");
        }
    }

    private static String outcomeOf(String text) {
        String t = clean(text);
        if (t == null) return null;
        if (t.equalsIgnoreCase(Mediation.SETTLED)) return Mediation.SETTLED;
        if (t.equalsIgnoreCase(Mediation.FAILED)) return Mediation.FAILED;
        return null;
    }

    private static String limited(String text, int max, String message) {
        String t = clean(text);
        if (t != null && t.length() > max) throw new IllegalArgumentException(message);
        return t;
    }

    private static String clean(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}
