package com.internyay.service;

import com.internyay.dto.*;
import com.internyay.entity.*;
import com.internyay.repository.*;
import com.internyay.util.CaseStatuses;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;

import static com.internyay.util.Texts.blankToNull;

@Service
@RequiredArgsConstructor
@Slf4j
public class HearingService {

    private final HearingRepository hearingRepo;
    private final CaseRepository caseRepo;
    private final UserRepository userRepo;
    private final DocumentService documentService;
    private final HearingDayService hearingDays;
    private final OrdersPolicyService ordersPolicy;
    private final ScrapingService scrapingService;
    private final OldCaseImportService oldCaseImport;
    private final TransactionTemplate tx;
    private final ManualCaptchaDesk captchaDesk;

    @Transactional(readOnly = true)
    public Page<HearingDto> list(Long userId, Long caseId, LocalDate from, LocalDate to, int page, int size) {
        Pageable p = PageRequest.of(page, size, Sort.by("date").ascending());
        LocalDate start = from != null ? from : LocalDate.of(1900, 1, 1);
        LocalDate end   = to   != null ? to   : LocalDate.of(2999, 12, 31);
        return hearingRepo.findByFilters(userId, caseId, start, end, p).map(HearingDto::from);
    }

    @Transactional(readOnly = true)
    public List<HearingDto> listForCase(Long caseId, Long userId) {
        Case c = ownedCase(caseId, userId);

        List<HearingDto> rows = hearingRepo.findByLegalCase_IdAndUser_IdOrderByDateDesc(caseId, userId)
                .stream().map(HearingDto::from).toList();

        OrdersPolicyService.Verdict orders = ordersPolicy.forCase(c);
        if (!orders.declared()) {
            rows.forEach(r -> {
                r.setOrdersNotDeclared(true);
                r.setOrdersNotDeclaredReason(orders.reason());
            });
        }

        return rows;
    }

    @Transactional
    public HearingDto update(Long id, HearingRequest req, Long userId) {
        Hearing h = findOwned(id, userId);
        boolean dateChanged = false;

        if (req.getDate() != null && !req.getDate().equals(h.getDate())) {
            hearingDays.assertAllowed(req.getDate(), userId, h.getLegalCase().getId());

            hearingRepo.findByLegalCase_IdAndUser_IdAndDate(
                            h.getLegalCase().getId(), userId, req.getDate())
                    .filter(other -> !other.getId().equals(id))
                    .ifPresent(other -> {
                        throw new IllegalArgumentException(
                                "This case already has an entry for " + req.getDate()
                                        + " — edit that one instead");
                    });

            h.setDate(req.getDate());
            dateChanged = true;

            if (h.getOrderDocId() == null) {
                h.setEcourtsOrderFile(null);
                h.setNoOrderOnRecord(null);
            }
        }

        if (req.getTime()    != null) h.setTime(blankToNull(req.getTime()));
        if (req.getNotes()   != null) h.setNotes(blankToNull(req.getNotes()));
        if (req.getOutcome() != null) h.setOutcome(blankToNull(req.getOutcome()));

        Hearing saved = hearingRepo.saveAndFlush(h);
        if (dateChanged) renumberOrders(saved.getLegalCase().getId(), userId);
        return HearingDto.from(saved);
    }

    @Transactional
    public NextHearingResponse delete(Long id, Long userId) {
        Hearing h = findOwned(id, userId);
        Case c = h.getLegalCase();
        Long caseId = c.getId();
        LocalDate deletedDate = h.getDate();

        detachOrder(h, userId);
        hearingRepo.delete(h);
        hearingRepo.flush();
        renumberOrders(caseId, userId);

        List<Hearing> remaining = hearingRepo.findByLegalCase_IdAndUser_IdOrderByDateDesc(caseId, userId);
        boolean wasNext = deletedDate != null && deletedDate.equals(c.getNextHearing());

        if (c.getNextHearing() != null && (remaining.isEmpty() || wasNext)) {
            LocalDate today = LocalDate.now();
            LocalDate upcoming = remaining.stream()
                    .map(Hearing::getDate)
                    .filter(d -> d != null && !d.isBefore(today))
                    .min(LocalDate::compareTo)
                    .orElse(null);

            c.setNextHearing(upcoming);
            c.setCauseListNo(null);
            c.setListingDate(null);
            caseRepo.save(c);
        }

        return new NextHearingResponse(caseId, c.getNextHearing(), null);
    }

    @Transactional
    public NextHearingResponse moveNextHearing(Long caseId, NextHearingRequest req, Long userId) {

        Case c = ownedCase(caseId, userId);

        if (req.getNextHearing() != null && !req.getNextHearing().equals(c.getNextHearing())) {
            hearingDays.assertAllowed(req.getNextHearing(), userId, caseId);
        }

        LocalDate closing = req.getClosingDate() != null ? req.getClosingDate() : c.getNextHearing();

        HearingDto recorded = null;

        boolean hasSomethingToRecord =
                blankToNull(req.getNotes()) != null || blankToNull(req.getOutcome()) != null;
        boolean dateIsMoving =
                req.getNextHearing() != null && !req.getNextHearing().equals(c.getNextHearing());

        if (closing != null && (hasSomethingToRecord || dateIsMoving)) {
            recorded = HearingDto.from(
                    upsert(caseId, closing, req.getNotes(), req.getOutcome(), null, userId));
            hearingRepo.flush();
            renumberOrders(caseId, userId);
        }

        if (req.getNextHearing() != null && !req.getNextHearing().equals(c.getNextHearing())) {
            keepCauseListNo(c, userId);
            c.setCauseListNo(null);
            c.setListingDate(null);
            c.setNextHearing(req.getNextHearing());
            caseRepo.save(c);
            recordHeard(c, req.getNextHearing(), userId);
        }

        return new NextHearingResponse(c.getId(), c.getNextHearing(), recorded);
    }

    @Transactional
    public boolean applyEcourtsNextHearing(Long caseId, LocalDate heardDate, LocalDate newDate) {
        if (heardDate == null || newDate == null || !newDate.isAfter(heardDate)) return false;

        Case c = caseRepo.findById(caseId).orElse(null);
        if (c == null || CaseStatuses.isClosed(c.getStatus()) || !heardDate.equals(c.getNextHearing())) return false;

        Long userId = c.getUser().getId();

        upsert(caseId, heardDate, null, null, null, userId);
        hearingRepo.flush();
        renumberOrders(caseId, userId);

        keepCauseListNo(c, userId);
        c.setCauseListNo(null);
        c.setListingDate(null);
        c.setNextHearing(newDate);
        caseRepo.save(c);
        recordHeard(c, newDate, userId);
        return true;
    }

    @Transactional
    public void recordHeard(Case legalCase, LocalDate date, Long userId) {
        if (date == null) return;
        if (hearingRepo.findByLegalCase_IdAndUser_IdAndDate(legalCase.getId(), userId, date).isPresent()) return;

        hearingRepo.saveAndFlush(Hearing.builder()
                .date(date)
                .legalCase(legalCase)
                .user(userRepo.getReferenceById(userId))
                .build());
        renumberOrders(legalCase.getId(), userId);
    }

    @Transactional
    public void keepCauseListNo(Case legalCase, Long userId) {
        Integer no = legalCase.getCauseListNo();
        LocalDate listed = legalCase.getListingDate();
        if (no == null || listed == null) return;

        recordHeard(legalCase, listed, userId);
        hearingRepo.findByLegalCase_IdAndUser_IdAndDate(legalCase.getId(), userId, listed).ifPresent(h -> {
            if (h.getCauseListNo() == null) {
                h.setCauseListNo(no);
                hearingRepo.save(h);
            }
        });
    }

    @Transactional
    public void clearWithdrawn(Long caseId, Long userId) {
        for (Hearing h : hearingRepo.findByLegalCase_IdAndUser_IdOrderByDateDesc(caseId, userId)) {
            if (com.internyay.util.CaseStatuses.WITHDRAWN_OUTCOME.equalsIgnoreCase(
                    h.getOutcome() == null ? "" : h.getOutcome().trim())) {
                h.setOutcome(null);
                hearingRepo.save(h);
            }
        }
    }

    @Transactional
    public LocalDate reopenFromWithdrawn(Long caseId, Long userId) {
        for (Hearing h : hearingRepo.findByLegalCase_IdAndUser_IdOrderByDateDesc(caseId, userId)) {
            String outcome = h.getOutcome() == null ? "" : h.getOutcome().trim();
            if (!com.internyay.util.CaseStatuses.WITHDRAWN_OUTCOME.equalsIgnoreCase(outcome)) continue;

            LocalDate date = h.getDate();
            h.setOutcome(null);
            hearingRepo.save(h);
            return date;
        }
        return null;
    }

    @Transactional
    public void recordWithdrawn(Case legalCase, LocalDate date, Long userId) {
        if (date == null) return;

        Hearing h = hearingRepo.findByLegalCase_IdAndUser_IdAndDate(legalCase.getId(), userId, date)
                .orElseGet(() -> Hearing.builder()
                        .date(date)
                        .legalCase(legalCase)
                        .user(userRepo.getReferenceById(userId))
                        .build());

        if (blankToNull(h.getOutcome()) == null) {
            h.setOutcome(com.internyay.util.CaseStatuses.WITHDRAWN_OUTCOME);
        }

        hearingRepo.saveAndFlush(h);
        renumberOrders(legalCase.getId(), userId);
    }

    @Transactional
    public HearingDto attachOrder(Long hearingId, MultipartFile file, String name, Long userId)
            throws IOException {

        Hearing h = findOwned(hearingId, userId);

        String label = (name == null || name.isBlank())
                ? "Order — " + h.getDate()
                : name.trim();

        DocumentDto stored = documentService.store(
                file, label, "Order", h.getLegalCase().getId(), null, userId);

        detachOrder(h, userId);

        h.setOrderDocId(stored.getId());
        h.setOrderDocName(stored.getName());

        return saveAndNumber(h, userId);
    }

    @Transactional
    public HearingDto attachFetchedOrder(Long hearingId, byte[] pdf, String fileName, Long userId) {

        Hearing h = findOwned(hearingId, userId);
        if (h.getOrderDocId() != null) return HearingDto.from(h);

        DocumentDto stored = documentService.storeBytes(
                pdf, fileName, "application/pdf",
                "Order — " + h.getDate(), "Order",
                h.getLegalCase().getId(), null, userId);

        h.setOrderDocId(stored.getId());
        h.setOrderDocName(stored.getName());
        h.setEcourtsOrderFile(fileName);

        return saveAndNumber(h, userId);
    }

    public Object fetchOrder(Long hearingId, Long userId) {
        record Target(String cnr, java.time.LocalDate date, boolean declared) {}

        Target target = tx.execute(status -> {
            Hearing h = findOwned(hearingId, userId);
            return new Target(h.getLegalCase().getCnrNo(), h.getDate(),
                    ordersPolicy.forCase(h.getLegalCase()).declared());
        });
        if (target == null) throw new IllegalArgumentException("Hearing not found");

        HearingDto current = tx.execute(status -> HearingDto.from(findOwned(hearingId, userId)));
        if (current != null && current.getOrderDocId() != null) return current;

        if (!target.declared()) throw new IllegalArgumentException("Orders are not declared for this case");
        if (target.cnr() == null || target.cnr().isBlank()) {
            throw new IllegalArgumentException("This case has no CNR number, so its order cannot be read from eCourts");
        }

        ScrapingService.Outcome<ScrapingService.FetchedOrder> outcome =
                scrapingService.orderOrManual(target.cnr(), target.date());

        if (outcome.value() != null) {
            ScrapingService.FetchedOrder order = outcome.value();
            return tx.execute(status -> attachFetchedOrder(hearingId, order.pdf(), order.fileName(), userId));
        }

        if (outcome.manual() == null) {
            throw new IllegalArgumentException(
                    "Could not download the order from eCourts right now, please try again in a moment");
        }

        ScrapingService.Manual manual = outcome.manual();
        return captchaDesk.open(userId, manual.session(),
                captcha -> scrapingService.submitManual(manual, captcha),
                result -> {
                    ScrapingService.FetchedOrder order = scrapingService.orderFrom(manual, result, target.date())
                            .orElseThrow(() -> new IllegalArgumentException(
                                    "eCourts has no order to download for this date yet"));
                    return tx.execute(status -> attachFetchedOrder(hearingId, order.pdf(), order.fileName(), userId));
                },
                "");
    }

    @Transactional(readOnly = true)
    public HearingDto toDto(Long hearingId, Long userId) {
        return HearingDto.from(findOwned(hearingId, userId));
    }

    @Transactional
    public HearingDto removeOrder(Long hearingId, Long userId) {
        Hearing h = findOwned(hearingId, userId);
        detachOrder(h, userId);
        return saveAndNumber(h, userId);
    }

    private Hearing upsert(Long caseId, LocalDate date, String notes, String outcome,
                           String time, Long userId) {

        Case legalCase = ownedCase(caseId, userId);

        Hearing h = hearingRepo.findByLegalCase_IdAndUser_IdAndDate(caseId, userId, date)
                .orElseGet(() -> Hearing.builder()
                        .date(date)
                        .legalCase(legalCase)
                        .user(userRepo.getReferenceById(userId))
                        .build());

        if (notes   != null) h.setNotes(blankToNull(notes));
        if (outcome != null) h.setOutcome(blankToNull(outcome));
        if (time    != null) h.setTime(blankToNull(time));

        return hearingRepo.save(h);
    }

    private void detachOrder(Hearing h, Long userId) {
        if (h.getOrderDocId() == null) return;

        try {
            documentService.delete(h.getOrderDocId(), userId);
        } catch (RuntimeException e) {
            log.debug("Order document {} for hearing {} could not be deleted: {}",
                    h.getOrderDocId(), h.getId(), e.getMessage());
        }

        h.setOrderDocId(null);
        h.setOrderDocName(null);
        h.setOrderSeq(null);
    }

    private HearingDto saveAndNumber(Hearing h, Long userId) {
        Hearing saved = hearingRepo.saveAndFlush(h);
        renumberOrders(saved.getLegalCase().getId(), userId);
        return HearingDto.from(saved);
    }

    @Transactional
    public void renumberOrders(Long caseId, Long userId) {
        int number = 0;
        for (Hearing h : hearingRepo.findWithOrdersInDateOrder(caseId, userId)) {

            DocumentMeta meta;
            try {
                meta = documentService.getMeta(h.getOrderDocId());
            } catch (java.util.NoSuchElementException e) {
                log.warn("Hearing {} points to order document {} that does not exist, link removed", h.getId(), h.getOrderDocId());
                h.setOrderDocId(null);
                h.setOrderDocName(null);
                h.setOrderSeq(null);
                hearingRepo.save(h);
                continue;
            }

            number++;

            boolean numberChanged = !java.util.Objects.equals(h.getOrderSeq(), number);
            boolean dateChanged = !h.getDate().equals(meta.getOrderDate());

            if (numberChanged || dateChanged) {
                h.setOrderSeq(number);
                hearingRepo.save(h);
                documentService.setOrderSeq(h.getOrderDocId(), number, h.getDate());
            }
        }
    }

    public OldCaseImportService.Result syncEcourtsHistory(Long caseId, EcourtsCaseService.Snapshot snap, Long userId) {
        if (snap == null || snap.hearings().isEmpty()) return new OldCaseImportService.Result(0);
        OldCaseImportService.Result r = tx.execute(status -> {
            Case c = caseRepo.findById(caseId).orElse(null);
            if (c == null || !c.getUser().getId().equals(userId)) return new OldCaseImportService.Result(0);
            OldCaseImportService.Result done = oldCaseImport.importHistoryDetailed(c, snap, userId);
            hearingRepo.flush();
            renumberOrders(caseId, userId);
            return done;
        });
        return r == null ? new OldCaseImportService.Result(0) : r;
    }

    private Case ownedCase(Long caseId, Long userId) {
        Case c = caseRepo.findById(caseId).orElseThrow(() -> new RuntimeException("Case not found"));
        if (!c.getUser().getId().equals(userId)) throw new RuntimeException("Forbidden");
        return c;
    }

    private Hearing findOwned(Long id, Long userId) {
        Hearing h = hearingRepo.findById(id).orElseThrow(() -> new RuntimeException("Hearing not found"));
        if (!h.getUser().getId().equals(userId)) throw new RuntimeException("Forbidden");
        return h;
    }
}
