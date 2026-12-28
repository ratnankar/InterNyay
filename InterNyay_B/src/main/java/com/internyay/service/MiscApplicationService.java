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

// Misc. applications filed in cases: add (in a case the advocate has or in a case created with it), edit, dispose off,
// documents. Everything is scoped to the owning advocate; someone else's application answers "not found"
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

    // Document type shown in the Documents page for the order and the additional documents of an application
    static final String ORDER_TYPE = "Misc. Application Order";
    static final String ADDITIONAL_TYPE = "Misc. Application - Additional";

    // Newest first, filtered by status, case and a search text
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

    // Totals for the filter chips: all, pending, disposed off, and the disposed ones that were allowed, disallowed or withdrawn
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

    // Applications that have a hearing on a date: the dashboard shows them as their own cards
    @Transactional(readOnly = true)
    public List<MiscApplicationDto> onDate(Long userId, String date) {
        LocalDate day = parseDate("Date", date);
        if (day == null) throw new IllegalArgumentException("Date is needed");

        List<MiscApplication> rows = repo.findOnDate(userId, day);
        return rows.stream().map(withDetails(rows)).toList();
    }

    // Number of misc. application hearing dates in each case (caseId -> count), added to the case's hearing history count
    @Transactional(readOnly = true)
    public Map<Long, Long> hearingCounts(Long userId) {
        Map<Long, Long> counts = new java.util.HashMap<>();
        for (Object[] row : hearingRepo.countByCase(userId)) counts.put((Long) row[0], ((Number) row[1]).longValue());
        return counts;
    }

    // The cases that have a misc. application hearing on each date (yyyy-MM-dd -> case ids), so the calendar counts them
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

    // Turns applications into DTOs with their documents and hearing history, each loaded once for the whole list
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

    // A case of the advocate that an application can be linked to: a real case, not another application read from eCourts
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

    // Adds an application. For a NEW case the case is created first (same rules as Add Case, except that the case no. and
    // the CNR are optional: client and court are needed), so nothing is saved when either part is refused
    @Transactional
    public MiscApplicationDto create(MiscApplicationRequest req, Long userId) {

        String type = clean(req.getApplicationType());
        if (type == null) throw new IllegalArgumentException("Choose or type the application");

        LocalDate filing = parseDate("Filing date", req.getFilingDate());
        if (filing == null) filing = LocalDate.now();
        LocalDate hearing = parseDate("Next hearing date", req.getHearingDate());

        // The case to link to is checked before the new case is created, so nothing is saved when it is refused
        Case linkTarget = req.isNewCase() && req.getLinkedCaseId() != null ? linkableCase(req.getLinkedCaseId(), userId) : null;

        Case legalCase = req.isNewCase() ? createCase(req, userId) : linkableCase(req.getCaseId(), userId);

        // Checked before anything is saved: a closed day or a full day stops the whole request
        if (hearing != null) hearingDays.assertAllowed(hearing, userId, legalCase.getId());

        MiscApplication saved = repo.save(MiscApplication.builder()
                .legalCase(legalCase)
                .user(userRepo.getReferenceById(userId))
                .applicationType(type)
                .filingDate(filing)
                .hearingDate(hearing)
                .status(MiscApplication.PENDING)
                .caseCreatedHere(req.isNewCase())
                .linkedCaseId(linkTarget == null ? null : linkTarget.getId())
                .build());

        recordHearing(saved);
        // Added with a CNR: from the start the application reads its hearing history, orders and status from eCourts through
        // its case, whether or not it is linked to another case
        if (req.isNewCase()) {
            adoptCnr(saved, userId);
            saved = repo.save(saved);
        }
        return toDto(saved);
    }

    // Edits the type, filing date and next hearing date. The case itself is not changed here
    @Transactional
    public MiscApplicationDto update(Long id, MiscApplicationRequest req, Long userId) {

        MiscApplication a = findOwned(id, userId);

        String type = clean(req.getApplicationType());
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
            portal.setTitle(clean(req.getCaseTitle()));
            portal.setClientId(req.getClientId());
            portal.setNextHearing(req.getHearingDate());
            // The rest of the case details can be edited too. Only what is sent changes; the CNR cannot be cleared here
            // (the application is read from eCourts by it), so an empty one is left as it is
            if (req.getCaseNo() != null) portal.setCaseNo(req.getCaseNo());
            if (clean(req.getCnrNo()) != null) portal.setCnrNo(clean(req.getCnrNo()));
            if (clean(req.getCourt()) != null) {
                portal.setCourt(clean(req.getCourt()));
                portal.setDistrict(req.getDistrict());
            }
            // Court room (court no. with its building and floor); an empty court no. clears it
            portal.setCourtNo(req.getCourtNo());
            portal.setBuilding(req.getBuilding());
            portal.setFloor(req.getFloor());
            caseService.update(a.getLegalCase().getId(), portal, userId);
            return toDto(repo.save(a));
        }

        // The case: another case for an application filed in an existing one, or the details of the case that was created with it
        if (a.isCaseCreatedHere()) {
            editOwnCase(a, req, userId);
            adoptCnr(a, userId);
        } else if (req.getCaseId() != null && !req.getCaseId().equals(a.getLegalCase().getId())) {
            moveToCase(a, req.getCaseId(), userId);
        }

        // An empty next hearing date clears it; a changed one must be an open day
        LocalDate hearing = parseDate("Next hearing date", req.getHearingDate());
        LocalDate held = a.getHearingDate();
        boolean hearingChanged = hearing != null && !hearing.equals(a.getHearingDate());
        if (hearingChanged) hearingDays.assertAllowed(hearing, userId, a.getLegalCase().getId());
        a.setHearingDate(hearing);

        MiscApplication saved = repo.save(a);
        if (hearingChanged) recordHearing(saved);
        // The note belongs to the hearing just held: the date the application was listed for until now
        String note = clean(req.getNote());
        if (hearingChanged && note != null && held != null) {
            hearingRepo.findByMiscApplicationIdAndHearingDate(saved.getId(), held).ifPresent(h -> {
                h.setNote(note);
                hearingRepo.save(h);
            });
        }
        return toDto(saved);
    }

    // Changes the date and note of one entry of the application's hearing history. When it was the next hearing date, that moves too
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
        // An empty note clears it
        String cleaned = clean(note);
        if (cleaned != null && cleaned.length() > 2000) throw new IllegalArgumentException("The note is too long");
        h.setNote(cleaned);
        hearingRepo.save(h);
        return toDto(a);
    }

    // Removes one entry of the hearing history. When it was the next hearing date, the application has no next date again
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

    // The hearing entry, only when it belongs to the application
    private MiscApplicationHearing ownedHearing(MiscApplication a, Long hearingId) {
        MiscApplicationHearing h = hearingRepo.findById(hearingId)
                .orElseThrow(() -> new NoSuchElementException("Hearing not found"));
        if (!h.getMiscApplicationId().equals(a.getId())) throw new NoSuchElementException("Hearing not found");
        return h;
    }

    // Marks the application as disposed off, as allowed, disallowed or withdrawn, on a date (the date is optional).
    // The order can be uploaded at any time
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

    // Back to pending (disposed off by mistake). The order and the other documents stay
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

    // Deletes the application with all its documents. A case it was filed in stays with its own hearing history; a case made
    // with the application goes too
    @Transactional
    public void delete(Long id, Long userId) {
        MiscApplication a = findOwned(id, userId);
        documentService.deleteAllForMiscApplication(a.getId());
        // The case that was made only for the application goes with it (it is not in Cases, so nothing else would remove it)
        if (a.isPortalSynced() || a.isCaseCreatedHere()) {
            caseService.delete(a.getLegalCase().getId(), userId);
            return;
        }
        repo.delete(a);
    }

    // Stores a file for the application: the application itself (replaces the earlier one), its order (at any time,
    // replaces the earlier one) or one more additional document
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

        // One application file and one order: the earlier one goes once the new one is safely stored
        if (!MiscApplicationDto.ROLE_ADDITIONAL.equals(r)) {
            for (DocumentDto old : documentService.listForOwnedMiscApplication(a.getId())) {
                if (r.equals(old.miscRole) && !old.id.equals(stored.id)) {
                    documentService.delete(old.id, userId);
                }
            }
        }

        return toDto(a);
    }

    // Removes one document of the application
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

    // A new case for the application: the same checks and numbering as Add Case (case no. and CNR optional), as a fresh case with no hearing date yet
    private Case createCase(MiscApplicationRequest req, Long userId) {

        if (req.getClientId() == null) throw new IllegalArgumentException("Choose the client");
        if (clean(req.getCaseTitle()) == null) throw new IllegalArgumentException("Enter the case title");
        if (clean(req.getCourt()) == null) throw new IllegalArgumentException("Choose the court");

        CaseRequest cr = new CaseRequest();
        cr.setTitle(clean(req.getCaseTitle()));
        cr.setCaseNo(clean(req.getCaseNo()));
        cr.setCnrNo(clean(req.getCnrNo()));
        cr.setIdsOptional(true);
        // The case exists for this application only: it is not listed in Cases
        cr.setMiscOnly(true);
        cr.setCourt(clean(req.getCourt()));
        cr.setDistrict(req.getDistrict());
        cr.setCourtNo(clean(req.getCourtNo()));
        cr.setBuilding(clean(req.getBuilding()));
        cr.setFloor(clean(req.getFloor()));
        cr.setClientId(req.getClientId());
        cr.setStatus("Pending");
        cr.setAddMode("MANUAL");

        CaseDto created = caseService.create(cr, userId);
        return ownedCase(created.getId(), userId);
    }

    // Files the application in another case of the same advocate; its documents follow it
    private void moveToCase(MiscApplication a, Long caseId, Long userId) {
        Case target = linkableCase(caseId, userId);
        if (a.getHearingDate() != null) hearingDays.assertAllowed(a.getHearingDate(), userId, target.getId());
        a.setLegalCase(target);
        documentService.moveMiscDocumentsToCase(a.getId(), target.getId());
    }

    // Edits the case that was created together with the application: title, case no., CNR, client and court.
    // Only what is sent is changed; an empty case no. or CNR clears it (they are optional here)
    private void editOwnCase(MiscApplication a, MiscApplicationRequest req, Long userId) {
        if (req.getCaseTitle() != null && clean(req.getCaseTitle()) == null) throw new IllegalArgumentException("Enter the case title");
        if (req.getCourt() != null && clean(req.getCourt()) == null) throw new IllegalArgumentException("Choose the court");

        CaseRequest cr = new CaseRequest();
        cr.setTitle(clean(req.getCaseTitle()));
        cr.setCaseNo(req.getCaseNo());
        cr.setCnrNo(req.getCnrNo() == null ? null : clean(req.getCnrNo()) == null ? "" : clean(req.getCnrNo()));
        cr.setClientId(req.getClientId());
        cr.setCourt(clean(req.getCourt()));
        cr.setDistrict(req.getDistrict());
        // Court room (court no. with its building and floor); an empty court no. clears it
        cr.setCourtNo(req.getCourtNo());
        cr.setBuilding(req.getBuilding());
        cr.setFloor(req.getFloor());
        cr.setIdsOptional(true);
        caseService.update(a.getLegalCase().getId(), cr, userId);
    }

    // A CNR added later to the case that was created with the application: from now on the application reads its next hearing
    // date, hearing history and status from eCourts through that case, like an application added by CNR. The dates the advocate
    // had written into the application's own history are kept in the case's history (the date still to come stays the next hearing
    // date), so nothing is lost. The page then runs the eCourts refresh right away, so the history fills in by itself.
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

    // Adds the application's next hearing date to its own hearing history (a date already there is not added twice).
    // The case's hearing history is not touched: the application has its own
    private void recordHearing(MiscApplication a) {
        if (a.getHearingDate() == null) return;
        if (hearingRepo.existsByMiscApplicationIdAndHearingDate(a.getId(), a.getHearingDate())) return;

        hearingRepo.save(MiscApplicationHearing.builder()
                .miscApplicationId(a.getId())
                .hearingDate(a.getHearingDate())
                .build());
    }

    private MiscApplicationDto toDto(MiscApplication a) {
        // Reloaded with the case, court and client so the DTO never reads a lazy relation
        MiscApplication full = repo.findWithCaseById(a.getId()).orElse(a);
        List<MiscHearingDto> hearings = full.isPortalSynced()
                ? portalHearingsOf(full)
                : hearingsOf(List.of(full.getId())).getOrDefault(full.getId(), List.of());
        return withLink(MiscApplicationDto.from(full, documentService.listForOwnedMiscApplication(full.getId()), hearings),
                full, linkedCases(List.of(full)));
    }

    // Name shown for a file when none is typed
    private static String defaultLabel(MiscApplication a, String role, MultipartFile file) {
        String original = file != null && file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank()
                ? file.getOriginalFilename() : a.getApplicationType();
        return MiscApplicationDto.ROLE_ORDER.equals(role) ? "Order — " + a.getApplicationType() : original;
    }

    // The application, only for its owner (404 for anyone else, so ids cannot be probed)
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

    // "allowed" / "Disallowed" / "Withdrawn" in any letter case, or null when it is none of these
    private static String outcomeOf(String text) {
        String t = clean(text);
        if (t == null) return null;
        if (t.equalsIgnoreCase(MiscApplication.ALLOWED)) return MiscApplication.ALLOWED;
        if (t.equalsIgnoreCase(MiscApplication.DISALLOWED)) return MiscApplication.DISALLOWED;
        if (t.equalsIgnoreCase(MiscApplication.WITHDRAWN)) return MiscApplication.WITHDRAWN;
        return null;
    }

    private static String clean(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }

    private static String blank(String s) {
        return clean(s);
    }
}
