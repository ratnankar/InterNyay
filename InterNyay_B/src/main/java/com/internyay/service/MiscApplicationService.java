package com.internyay.service;

import com.internyay.dto.*;
import com.internyay.entity.Case;
import com.internyay.entity.DocumentMeta;
import com.internyay.entity.Hearing;
import com.internyay.entity.MiscApplication;
import com.internyay.entity.MiscApplicationHearing;
import com.internyay.repository.HearingRepository;
import com.internyay.repository.MiscApplicationHearingRepository;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.MiscApplicationRepository;
import com.internyay.repository.UserRepository;
import com.internyay.util.CaseStatuses;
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
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.NoSuchElementException;

import static com.internyay.util.Texts.blankToNull;

@Service
@RequiredArgsConstructor
public class MiscApplicationService {

    private final MiscApplicationRepository repo;
    private final CaseRepository caseRepo;
    private final UserRepository userRepo;
    private final CaseService caseService;
    private final DocumentService documentService;
    private final HearingDayService hearingDays;
    private final MiscApplicationHearingRepository hearingRepo;
    private final HearingRepository caseHearingRepo;

    static final String ORDER_TYPE = "Misc. Application Order";
    static final String ADDITIONAL_TYPE = "Misc. Application - Additional";

    @Transactional(readOnly = true)
    public Page<MiscApplicationDto> list(Long userId, String status, String outcome, Long caseId, String search, int page, int size) {

        Pageable p = PageRequest.of(page, size, Sort.by("createdAt").descending().and(Sort.by("id").descending()));
        Page<MiscApplication> rows = repo.findByFilters(userId, blank(status), outcomeOf(outcome), caseId, blank(search), p);

        return rows.map(withDetails(rows.getContent()));
    }

    @Transactional(readOnly = true)
    public List<MiscApplicationDto> forClient(Long userId, Long clientId) {
        List<MiscApplication> rows = repo.findForClient(userId, clientId);
        return rows.stream().map(withDetails(rows)).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Long> counts(Long userId) {
        long pending = 0, disposed = 0, allowed = 0, disallowed = 0, withdrawn = 0;
        for (Object[] row : repo.countByStatus(userId)) {
            String status = (String) row[0];
            String outcome = (String) row[1];
            long n = ((Number) row[2]).longValue();
            if (MiscApplication.DISPOSED_OFF.equals(status)) {
                disposed += n;
                if (MiscApplication.ALLOWED.equals(outcome)) allowed += n;
                else if (MiscApplication.DISALLOWED.equals(outcome)) disallowed += n;
                else if (MiscApplication.WITHDRAWN.equals(outcome)) withdrawn += n;
            } else {
                pending += n;
            }
        }
        Map<String, Long> out = new java.util.LinkedHashMap<>();
        out.put("all", pending + disposed);
        out.put("pending", pending);
        out.put("disposed", disposed);
        out.put("allowed", allowed);
        out.put("disallowed", disallowed);
        out.put("withdrawn", withdrawn);
        return out;
    }

    @Transactional(readOnly = true)
    public List<MiscApplicationDto> onDate(Long userId, String date) {
        LocalDate day = parseDate("Date", date);
        if (day == null) throw new IllegalArgumentException("Date is needed");

        List<MiscApplication> rows = repo.findOnDate(userId, day);
        return rows.stream().map(withDetails(rows)).toList();
    }

    @Transactional(readOnly = true)
    public Map<Long, Long> hearingCounts(Long userId) {
        Map<Long, Long> counts = new java.util.HashMap<>();
        for (Object[] row : hearingRepo.countByCase(userId)) counts.put((Long) row[0], ((Number) row[1]).longValue());
        return counts;
    }

    @Transactional(readOnly = true)
    public Map<String, List<Long>> hearingDates(Long userId) {
        Map<String, List<Long>> byDate = new java.util.TreeMap<>();
        for (Object[] row : hearingRepo.caseIdsByDate(userId)) {
            byDate.computeIfAbsent(String.valueOf(row[0]), k -> new java.util.ArrayList<>()).add((Long) row[1]);
        }
        for (Object[] row : repo.portalNextHearings(userId)) {
            byDate.computeIfAbsent(String.valueOf(row[0]), k -> new java.util.ArrayList<>()).add((Long) row[1]);
        }
        for (Object[] row : repo.portalHearingDates(userId)) {
            byDate.computeIfAbsent(String.valueOf(row[0]), k -> new java.util.ArrayList<>()).add((Long) row[1]);
        }
        return byDate;
    }

    private java.util.function.Function<MiscApplication, MiscApplicationDto> withDetails(List<MiscApplication> rows) {
        List<Long> ids = rows.stream().map(MiscApplication::getId).toList();
        Map<Long, List<DocumentDto>> docs = documentService.mapByMiscApplicationIds(ids);
        Map<Long, List<MiscHearingDto>> hearings = hearingsOf(ids);
        Map<Long, Case> linked = linkedCases(rows);
        return a -> withLink(MiscApplicationDto.from(a, docs.getOrDefault(a.getId(), List.of()),
                a.isPortalSynced() ? portalHearingsOf(a) : hearings.getOrDefault(a.getId(), List.of())), a, linked);
    }

    private Map<Long, Case> linkedCases(List<MiscApplication> rows) {
        List<Long> ids = rows.stream().map(MiscApplication::getLinkedCaseId).filter(java.util.Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) return Map.of();
        return caseRepo.findAllById(ids).stream().collect(Collectors.toMap(Case::getId, c -> c));
    }

    private MiscApplicationDto withLink(MiscApplicationDto dto, MiscApplication a, Map<Long, Case> linked) {
        Case c = a.getLinkedCaseId() == null ? null : linked.get(a.getLinkedCaseId());
        if (c != null) {
            dto.linkedCaseId = c.getId();
            dto.linkedCaseTitle = c.getTitle();
            dto.linkedCaseNo = c.getCaseNo();
        }
        return dto;
    }

    @Transactional
    public MiscApplicationDto linkCase(Long id, Long caseId, Long userId) {
        MiscApplication a = findOwned(id, userId);
        if (!a.isPortalSynced() && !a.isCaseCreatedHere()) throw new IllegalArgumentException("Only an application with its own case can be linked to a case");
        if (caseId == null) {
            a.setLinkedCaseId(null);
        } else {
            Case c = linkableCase(caseId, userId);
            if (c.getId().equals(a.getLegalCase().getId())) throw new IllegalArgumentException("Choose a case");
            a.setLinkedCaseId(c.getId());
        }
        return toDto(repo.save(a));
    }

    private Case linkableCase(Long caseId, Long userId) {
        Case c = ownedCase(caseId, userId);
        if (c.isMiscPortal()) throw new IllegalArgumentException("Choose a case");
        return c;
    }

    private List<MiscHearingDto> portalHearingsOf(MiscApplication a) {
        return caseHearingRepo.findByLegalCase_IdAndUser_IdOrderByDateDesc(a.getLegalCase().getId(), a.getUser().getId()).stream()
                .map(h -> {
                    HearingDto order = HearingDto.from(h);
                    return MiscHearingDto.builder().id(h.getId()).date(h.getDate().toString()).note(h.getNotes())
                            .causeListNo(h.getCauseListNo())
                            .orderDocId(order.getOrderDocId()).orderDocName(order.getOrderDocName())
                            .orderOnEcourts(order.isOrderOnEcourts()).orderDue(order.isOrderDue())
                            .noOrderOnRecord(order.isNoOrderOnRecord())
                            .build();
                })
                .toList();
    }

    private Map<Long, List<MiscHearingDto>> hearingsOf(List<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        return hearingRepo.findByMiscApplicationIdInOrderByHearingDateDesc(ids).stream()
                .collect(Collectors.groupingBy(MiscApplicationHearing::getMiscApplicationId,
                        Collectors.mapping(h -> MiscHearingDto.builder().id(h.getId()).date(h.getHearingDate().toString()).note(h.getNote()).build(),
                                Collectors.toList())));
    }

    @Transactional(readOnly = true)
    public MiscApplicationDto get(Long id, Long userId) {
        return toDto(findOwned(id, userId));
    }

    @Transactional
    public MiscApplicationDto create(MiscApplicationRequest req, Long userId) {

        String type = blankToNull(req.getApplicationType());
        if (type == null) throw new IllegalArgumentException("Choose or type the application");

        LocalDate filing = parseDate("Filing date", req.getFilingDate());
        if (filing == null) filing = LocalDate.now();
        LocalDate hearing = parseDate("Next hearing date", req.getHearingDate());

        Case linkTarget = req.isNewCase() && req.getLinkedCaseId() != null ? linkableCase(req.getLinkedCaseId(), userId) : null;

        Case legalCase = req.isNewCase() ? createCase(req, userId) : linkableCase(req.getCaseId(), userId);

        boolean fetched = isFetched(req) && legalCase.getCnrNo() != null;
        if (fetched) hearing = legalCase.getNextHearing();
        else if (hearing != null) hearingDays.assertAllowed(hearing, userId, legalCase.getId());

        MiscApplication saved = repo.save(MiscApplication.builder()
                .legalCase(legalCase)
                .user(userRepo.getReferenceById(userId))
                .applicationType(type)
                .filingDate(filing)
                .hearingDate(hearing)
                .status(CaseStatuses.isClosed(legalCase.getStatus()) && fetched ? MiscApplication.DISPOSED_OFF : MiscApplication.PENDING)
                .caseCreatedHere(req.isNewCase())
                .linkedCaseId(linkTarget == null ? null : linkTarget.getId())
                .build());

        if (!fetched) recordHearing(saved);
        if (req.isNewCase()) {
            adoptCnr(saved, userId);
            saved = repo.save(saved);
        }
        return toDto(saved);
    }

    @Transactional
    public MiscApplicationDto update(Long id, MiscApplicationRequest req, Long userId) {

        MiscApplication a = findOwned(id, userId);

        String type = blankToNull(req.getApplicationType());
        if (type == null) throw new IllegalArgumentException("Choose or type the application");
        if (!type.equals(a.getApplicationType())) {
            a.setApplicationType(type);
            documentService.retypeMiscDocuments(a.getId(), MiscApplicationDto.ROLE_APPLICATION, type);
        }

        if (req.getFilingDate() != null) {
            LocalDate filing = parseDate("Filing date", req.getFilingDate());
            if (filing != null) a.setFilingDate(filing);
        }

        if (a.isPortalSynced()) {
            CaseRequest portal = new CaseRequest();
            portal.setIdsOptional(true);
            portal.setTitle(blankToNull(req.getCaseTitle()));
            portal.setClientId(req.getClientId());
            portal.setNextHearing(req.getHearingDate());
            if (req.getCaseNo() != null) portal.setCaseNo(req.getCaseNo());
            if (blankToNull(req.getCnrNo()) != null) portal.setCnrNo(blankToNull(req.getCnrNo()));
            if (blankToNull(req.getCourt()) != null) {
                portal.setCourt(blankToNull(req.getCourt()));
                portal.setDistrict(req.getDistrict());
            }
            portal.setCourtNo(req.getCourtNo());
            portal.setBuilding(req.getBuilding());
            portal.setFloor(req.getFloor());
            applyFileNo(portal, req.getFileNo());
            caseService.update(a.getLegalCase().getId(), portal, userId);
            return toDto(repo.save(a));
        }

        if (a.isCaseCreatedHere()) {
            editOwnCase(a, req, userId);
            adoptCnr(a, userId);
        } else if (req.getCaseId() != null && !req.getCaseId().equals(a.getLegalCase().getId())) {
            moveToCase(a, req.getCaseId(), userId);
        }

        LocalDate hearing = parseDate("Next hearing date", req.getHearingDate());
        LocalDate held = a.getHearingDate();
        boolean hearingChanged = hearing != null && !hearing.equals(a.getHearingDate());
        if (hearingChanged) hearingDays.assertAllowed(hearing, userId, a.getLegalCase().getId());
        a.setHearingDate(hearing);

        MiscApplication saved = repo.save(a);
        if (hearingChanged) recordHearing(saved);
        String note = blankToNull(req.getNote());
        if (hearingChanged && note != null && held != null) {
            hearingRepo.findByMiscApplicationIdAndHearingDate(saved.getId(), held).ifPresent(h -> {
                h.setNote(note);
                hearingRepo.save(h);
            });
        }
        return toDto(saved);
    }

    @Transactional
    public MiscApplicationDto updateHearing(Long id, Long hearingId, String date, String note, Long userId) {
        MiscApplication a = findOwned(id, userId);
        assertManualHistory(a);
        MiscApplicationHearing h = ownedHearing(a, hearingId);

        LocalDate day = parseDate("Hearing date", date);
        if (day == null) throw new IllegalArgumentException("A hearing entry needs a date");

        if (!day.equals(h.getHearingDate())) {
            if (hearingRepo.existsByMiscApplicationIdAndHearingDate(a.getId(), day)) {
                throw new IllegalArgumentException("This application already has a hearing on that date");
            }
            hearingDays.assertAllowed(day, userId, a.getLegalCase().getId());

            boolean wasNext = h.getHearingDate().equals(a.getHearingDate());
            h.setHearingDate(day);
            hearingRepo.save(h);
            if (wasNext) {
                a.setHearingDate(day);
                repo.save(a);
            }
        }
        String cleaned = blankToNull(note);
        if (cleaned != null && cleaned.length() > 2000) throw new IllegalArgumentException("The note is too long");
        h.setNote(cleaned);
        hearingRepo.save(h);
        return toDto(a);
    }

    @Transactional
    public MiscApplicationDto deleteHearing(Long id, Long hearingId, Long userId) {
        MiscApplication a = findOwned(id, userId);
        assertManualHistory(a);
        MiscApplicationHearing h = ownedHearing(a, hearingId);

        boolean wasNext = h.getHearingDate().equals(a.getHearingDate());
        hearingRepo.delete(h);
        if (wasNext) {
            a.setHearingDate(null);
            repo.save(a);
        }
        return toDto(a);
    }

    private static void assertManualHistory(MiscApplication a) {
        if (a.isPortalSynced()) throw new IllegalArgumentException("The hearing history of this application is updated from eCourts");
    }

    private MiscApplicationHearing ownedHearing(MiscApplication a, Long hearingId) {
        MiscApplicationHearing h = hearingRepo.findById(hearingId)
                .orElseThrow(() -> new NoSuchElementException("Hearing not found"));
        if (!h.getMiscApplicationId().equals(a.getId())) throw new NoSuchElementException("Hearing not found");
        return h;
    }

    @Transactional
    public MiscApplicationDto dispose(Long id, String disposedOn, String outcome, Long userId) {

        MiscApplication a = findOwned(id, userId);

        String result = outcomeOf(outcome);
        if (result == null) throw new IllegalArgumentException("Choose whether the application was allowed, disallowed or withdrawn");

        LocalDate day = parseDate("Disposal date", disposedOn);

        if (a.isPortalSynced()) {
            CaseRequest portal = new CaseRequest();
            portal.setIdsOptional(true);
            portal.setStatus(MiscApplication.WITHDRAWN.equals(result) ? CaseStatuses.WITHDRAWN : CaseStatuses.DECIDED);
            if (day != null) portal.setDecisionDate(day.toString());
            caseService.update(a.getLegalCase().getId(), portal, userId);
            a.setDisposalOutcome(result);
            repo.save(a);
            return toDto(a);
        }

        a.setStatus(MiscApplication.DISPOSED_OFF);
        a.setDisposedOn(day);
        a.setDisposalOutcome(result);

        return toDto(repo.save(a));
    }

    @Transactional
    public MiscApplicationDto reopen(Long id, Long userId) {

        MiscApplication a = findOwned(id, userId);

        if (a.isPortalSynced()) {
            CaseRequest portal = new CaseRequest();
            portal.setIdsOptional(true);
            portal.setStatus(MiscApplication.PENDING);
            caseService.update(a.getLegalCase().getId(), portal, userId);
            a.setDisposalOutcome(null);
            repo.save(a);
            return toDto(a);
        }

        a.setStatus(MiscApplication.PENDING);
        a.setDisposedOn(null);
        a.setDisposalOutcome(null);

        return toDto(repo.save(a));
    }

    @Transactional
    public void delete(Long id, Long userId) {
        MiscApplication a = findOwned(id, userId);
        documentService.deleteAllForMiscApplication(a.getId());
        if (a.isPortalSynced() || a.isCaseCreatedHere()) {
            caseService.delete(a.getLegalCase().getId(), userId);
            return;
        }
        repo.delete(a);
    }

    @Transactional
    public MiscApplicationDto uploadDocument(Long id, MultipartFile file, String name, String role, Long userId)
            throws IOException {

        MiscApplication a = findOwned(id, userId);
        String r = role == null ? "" : role.trim().toUpperCase();

        String type;
        switch (r) {
            case MiscApplicationDto.ROLE_APPLICATION -> type = a.getApplicationType();
            case MiscApplicationDto.ROLE_ORDER -> type = ORDER_TYPE;
            case MiscApplicationDto.ROLE_ADDITIONAL -> type = ADDITIONAL_TYPE;
            default -> throw new IllegalArgumentException("Choose what the file is: application, order or additional document");
        }

        String label = (name == null || name.isBlank())
                ? defaultLabel(a, r, file)
                : name.trim();

        DocumentDto stored = documentService.storeForMiscApplication(
                file, label, type, a.getLegalCase().getId(), a.getId(), r, userId);

        if (!MiscApplicationDto.ROLE_ADDITIONAL.equals(r)) {
            for (DocumentDto old : documentService.listForOwnedMiscApplication(a.getId())) {
                if (r.equals(old.miscRole) && !old.id.equals(stored.id)) {
                    documentService.delete(old.id, userId);
                }
            }
        }

        return toDto(a);
    }

    @Transactional
    public MiscApplicationDto removeDocument(Long id, String docId, Long userId) {

        MiscApplication a = findOwned(id, userId);
        DocumentMeta meta = documentService.getMeta(docId);

        if (!a.getId().equals(meta.getMiscApplicationId())) {
            throw new NoSuchElementException("Document not found");
        }

        documentService.delete(docId, userId);
        return toDto(a);
    }

    private Case createCase(MiscApplicationRequest req, Long userId) {

        if (req.getClientId() == null) throw new IllegalArgumentException("Choose the client");
        if (blankToNull(req.getCaseTitle()) == null) throw new IllegalArgumentException("Enter the case title");
        if (blankToNull(req.getCourt()) == null) throw new IllegalArgumentException("Choose the court");

        CaseRequest cr = new CaseRequest();
        cr.setTitle(blankToNull(req.getCaseTitle()));
        cr.setCaseNo(blankToNull(req.getCaseNo()));
        cr.setCnrNo(blankToNull(req.getCnrNo()));
        cr.setIdsOptional(true);
        cr.setMiscOnly(true);
        cr.setCourt(blankToNull(req.getCourt()));
        cr.setDistrict(req.getDistrict());
        cr.setCourtNo(blankToNull(req.getCourtNo()));
        cr.setBuilding(blankToNull(req.getBuilding()));
        cr.setFloor(blankToNull(req.getFloor()));
        cr.setClientId(req.getClientId());
        cr.setStatus("Pending");
        cr.setFileNo(blankToNull(req.getFileNo()));
        cr.setAddMode("MANUAL");
        if (isFetched(req)) {
            cr.setAddMode("CNR");
            cr.setLookupToken(req.getLookupToken().trim());
            cr.setFilingDate(blankToNull(req.getFilingDate()));
            cr.setNextHearing(blankToNull(req.getHearingDate()));
        }

        CaseDto created = caseService.create(cr, userId);
        return ownedCase(created.getId(), userId);
    }

    private static boolean isFetched(MiscApplicationRequest req) {
        return req.isNewCase() && blankToNull(req.getLookupToken()) != null && blankToNull(req.getCnrNo()) != null;
    }

    private static void applyFileNo(CaseRequest cr, String fileNo) {
        if (fileNo == null) return;
        cr.setFileNo(fileNo.trim());
        cr.setNoFileNumber(fileNo.isBlank());
    }

    private void moveToCase(MiscApplication a, Long caseId, Long userId) {
        Case target = linkableCase(caseId, userId);
        if (a.getHearingDate() != null) hearingDays.assertAllowed(a.getHearingDate(), userId, target.getId());
        a.setLegalCase(target);
        documentService.moveMiscDocumentsToCase(a.getId(), target.getId());
    }

    private void editOwnCase(MiscApplication a, MiscApplicationRequest req, Long userId) {
        if (req.getCaseTitle() != null && blankToNull(req.getCaseTitle()) == null) throw new IllegalArgumentException("Enter the case title");
        if (req.getCourt() != null && blankToNull(req.getCourt()) == null) throw new IllegalArgumentException("Choose the court");

        CaseRequest cr = new CaseRequest();
        cr.setTitle(blankToNull(req.getCaseTitle()));
        cr.setCaseNo(req.getCaseNo());
        cr.setCnrNo(req.getCnrNo() == null ? null : blankToNull(req.getCnrNo()) == null ? "" : blankToNull(req.getCnrNo()));
        cr.setClientId(req.getClientId());
        cr.setCourt(blankToNull(req.getCourt()));
        cr.setDistrict(req.getDistrict());
        cr.setCourtNo(req.getCourtNo());
        cr.setBuilding(req.getBuilding());
        cr.setFloor(req.getFloor());
        applyFileNo(cr, req.getFileNo());
        cr.setIdsOptional(true);
        caseService.update(a.getLegalCase().getId(), cr, userId);
    }

    private void adoptCnr(MiscApplication a, Long userId) {
        if (a.isPortalSynced()) return;
        Case c = caseRepo.findById(a.getLegalCase().getId()).orElse(null);
        if (c == null || c.getCnrNo() == null || c.getCnrNo().isBlank()) return;

        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"));
        LocalDate upcoming = a.getHearingDate();
        for (MiscApplicationHearing h : hearingRepo.findByMiscApplicationIdInOrderByHearingDateDesc(List.of(a.getId()))) {
            LocalDate day = h.getHearingDate();
            if (day == null || !day.isBefore(today) || day.equals(upcoming)) continue;
            Hearing entry = caseHearingRepo.findByLegalCase_IdAndUser_IdAndDate(c.getId(), userId, day).orElse(null);
            if (entry == null) {
                entry = Hearing.builder().date(day).legalCase(c).user(userRepo.getReferenceById(userId)).build();
            }
            if (entry.getNotes() == null || entry.getNotes().isBlank()) entry.setNotes(h.getNote());
            caseHearingRepo.save(entry);
        }

        if (c.getNextHearing() == null && upcoming != null) {
            c.setNextHearing(upcoming);
            caseRepo.save(c);
        }
        a.setPortalSynced(true);
    }

    private void recordHearing(MiscApplication a) {
        if (a.getHearingDate() == null) return;
        if (hearingRepo.existsByMiscApplicationIdAndHearingDate(a.getId(), a.getHearingDate())) return;

        hearingRepo.save(MiscApplicationHearing.builder()
                .miscApplicationId(a.getId())
                .hearingDate(a.getHearingDate())
                .build());
    }

    private MiscApplicationDto toDto(MiscApplication a) {
        MiscApplication full = repo.findWithCaseById(a.getId()).orElse(a);
        List<MiscHearingDto> hearings = full.isPortalSynced()
                ? portalHearingsOf(full)
                : hearingsOf(List.of(full.getId())).getOrDefault(full.getId(), List.of());
        return withLink(MiscApplicationDto.from(full, documentService.listForOwnedMiscApplication(full.getId()), hearings),
                full, linkedCases(List.of(full)));
    }

    private static String defaultLabel(MiscApplication a, String role, MultipartFile file) {
        String original = file != null && file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank()
                ? file.getOriginalFilename() : a.getApplicationType();
        return MiscApplicationDto.ROLE_ORDER.equals(role) ? "Order — " + a.getApplicationType() : original;
    }

    private MiscApplication findOwned(Long id, Long userId) {
        MiscApplication a = repo.findWithCaseById(id)
                .orElseThrow(() -> new NoSuchElementException("Application not found"));
        if (!a.getUser().getId().equals(userId)) throw new NoSuchElementException("Application not found");
        return a;
    }

    private Case ownedCase(Long caseId, Long userId) {
        if (caseId == null) throw new IllegalArgumentException("Choose the case");
        Case c = caseRepo.findById(caseId).orElseThrow(() -> new NoSuchElementException("Case not found"));
        if (c.getUser() == null || !c.getUser().getId().equals(userId)) throw new NoSuchElementException("Case not found");
        return c;
    }

    private static LocalDate parseDate(String label, String text) {
        if (text == null || text.isBlank()) return null;
        try {
            return LocalDate.parse(text.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException(label + " is not a valid date");
        }
    }

    private static String outcomeOf(String text) {
        String t = blankToNull(text);
        if (t == null) return null;
        if (t.equalsIgnoreCase(MiscApplication.ALLOWED)) return MiscApplication.ALLOWED;
        if (t.equalsIgnoreCase(MiscApplication.DISALLOWED)) return MiscApplication.DISALLOWED;
        if (t.equalsIgnoreCase(MiscApplication.WITHDRAWN)) return MiscApplication.WITHDRAWN;
        return null;
    }

    private static String blank(String s) {
        return blankToNull(s);
    }
}
