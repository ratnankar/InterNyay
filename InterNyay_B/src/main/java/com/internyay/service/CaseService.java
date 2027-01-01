package com.internyay.service;

import com.internyay.dto.*;
import com.internyay.entity.*;
import com.internyay.repository.*;
import com.internyay.util.CaseCatalog;
import com.internyay.util.CaseStatuses;
import com.internyay.util.CaseText;
import com.internyay.util.FeeMapper;
import com.internyay.util.MiscTag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import static com.internyay.util.Texts.blankToNull;
import static com.internyay.util.Texts.emptyToNull;

@Service
@Slf4j
@RequiredArgsConstructor
public class CaseService {

    private final OptionService options;
    private final CourtService courtService;
    private final com.internyay.repository.PoliceStationRepository policeStationRepo;

    private final CaseRepository caseRepo;
    private final ClientRepository clientRepo;
    private final UserRepository userRepo;
    private final DocumentService documentService;
    private final HearingDayService hearingDays;
    private final HearingRepository hearingRepo;
    private final JudgeService judgeService;
    private final FileNumberService fileNumbers;
    private final HearingService hearingService;
    private final CnrLookupService cnrLookup;
    private final OldCaseImportService oldCaseImport;
    private final MiscApplicationRepository miscApplicationRepo;

    @Transactional(readOnly = true)
    public Page<CaseDto> list(Long userId, String search, String status, String type,
                              Long clientId, int page, int size) {

        Pageable p = PageRequest.of(page, size, Sort.by("createdAt").descending());

        Page<Case> cases = caseRepo.findByFilters(
                userId, emptyToNull(search), emptyToNull(status), emptyToNull(type), clientId, p);

        Map<Long, List<DocumentDto>> docs = documentService.mapByCaseIds(
                cases.getContent().stream().map(Case::getId).toList());

        Map<Long, JudgeCourtNoDto> judges = judgeService.judgeMatchesFor(cases.getContent());

        return cases.map(c -> withJudge(
                CaseDto.from(c, docs.getOrDefault(c.getId(), List.of())), judges.get(c.getId())));
    }

    private static final String CNR_REQUIRED = "Enter the 16-character CNR number";
    private static final String CASE_NO_REQUIRED = "Enter the case number";
    private static final String CLIENT_REQUIRED = "Please select the client for this case";

    private static String requireCnr(String raw) {
        String cnr = EcourtsCaseService.normalizeCnr(raw);
        if (cnr == null) throw new IllegalArgumentException(CNR_REQUIRED);
        return cnr;
    }

    public void assertCnrFree(String rawCnr, Long userId) {
        String cnr = EcourtsCaseService.normalizeCnr(rawCnr);
        if (cnr != null && caseRepo.existsByUser_IdAndCnrNoIgnoreCase(userId, cnr))
            throw new IllegalArgumentException("You already have a case with this CNR number (" + cnr + ")");
    }

    @Transactional
    public CaseDto create(CaseRequest req, Long userId) {

        User user = userRepo.getReferenceById(userId);

        boolean juvenile = courtService.isJuvenileJusticeBoard(courtService.placeOf(req.getCourt(), req.getDistrict()));
        boolean byCnr = req.isCnrMode() && !juvenile;

        if (req.getClientId() == null && !byCnr) throw new IllegalArgumentException(CLIENT_REQUIRED);
        Client client = req.getClientId() == null ? null : ownedClient(req.getClientId(), userId);

        String cnr = null;
        EcourtsCaseService.Snapshot snap = null;
        CnrLookupService.Claim claim = null;
        boolean cnrWanted = !juvenile && (!req.idsOptional || blankToNull(req.getCnrNo()) != null);
        if (cnrWanted) {
            cnr = EcourtsCaseService.normalizeCnr(req.getCnrNo());
            if (cnr == null) throw new IllegalArgumentException(CNR_REQUIRED);
            assertCnrFree(cnr, userId);

            claim = byCnr ? cnrLookup.claim(userId, req.getLookupToken(), cnr) : null;
            snap = claim == null ? null : claim.snapshot();
        }

        String caseNo = CaseText.normalizeCaseNo(blankToNull(req.getCaseNo()));
        if (caseNo == null && !juvenile && !req.idsOptional) throw new IllegalArgumentException(CASE_NO_REQUIRED);
        if (caseNo != null && caseRepo.existsByUser_IdAndCaseNoIgnoreCase(userId, caseNo))
            throw new IllegalArgumentException("You already have a case with case number \"" + caseNo + "\"");

        LocalDate nextHearing;
        String status = req.getStatus() != null ? req.getStatus() : "Pending";

        if (snap != null && byCnr) {
            if (snap.disposed()) {
                status = snap.withdrawn() ? CaseStatuses.WITHDRAWN : CaseStatuses.DECIDED;
                nextHearing = null;
            } else {
                nextHearing = snap.nextHearing();
            }
        } else {
            nextHearing = parseDate("Next hearing date", req.getNextHearing());
            hearingDays.assertAllowed(nextHearing, userId);
        }

        boolean portalApplication = byCnr && !req.isMiscOnly() && MiscTag.in(caseNo);

        Case c = Case.builder()
                .title(CaseText.normalizeTitle(req.getTitle()))
                .caseNo(caseNo)
                .cnrNo(cnr)
                .status(status)
                .description(req.getDescription())
                .nextHearing(nextHearing)
                .client(client)
                .user(user)
                .miscPortal(portalApplication || req.isMiscOnly())
                .build();

        applyCourt(c, req.getCourt(), req.getDistrict());
        setRoom(c, req);
        c.setAdditionalClients(resolveAdditionalClients(req.getAdditionalClientIds(), client == null ? null : client.getId(), userId));
        applyClassification(c, req);
        applyFilingAndParties(c, req);
        applyOpponents(c, req.getOpponents());
        applyNonClients(c, req.getNonClients());
        applyClientSubTypes(c, req.getClientSubTypes());
        applyClientCaseNames(c, req.getClientCaseNames());
        if (!c.isMiscPortal() || blankToNull(req.getFileNo()) != null) numberNewCase(c, req, userId);

        FeeMapper.applyFeeFields(c, req);
        clearStageWhenClosed(c);

        Case saved = caseRepo.save(c);

        if (snap != null) oldCaseImport.importHistory(saved, snap, userId);

        if (portalApplication) {
            miscApplicationRepo.save(MiscApplication.builder()
                    .legalCase(saved)
                    .user(user)
                    .applicationType(miscApplicationType(saved))
                    .filingDate(saved.getFilingDate())
                    .hearingDate(saved.getNextHearing())
                    .status(CaseStatuses.isClosed(saved.getStatus()) ? MiscApplication.DISPOSED_OFF : MiscApplication.PENDING)
                    .caseCreatedHere(true)
                    .portalSynced(true)
                    .build());
        }

        if (saved.getNextHearing() != null) {
            hearingService.recordHeard(saved, saved.getNextHearing(), userId);
        }

        return toDto(saved);
    }

    private static void clearStageWhenClosed(Case c) {
        if (CaseStatuses.isClosed(c.getStatus())) c.setCaseStage(null);
    }

    private String miscApplicationType(Case c) {
        String type = blankToNull(c.getCaseType());
        if (type == null && c.getCaseNo() != null) {
            type = blankToNull(c.getCaseNo().replaceAll("\\s*\\d+\\s*/\\s*\\d+\\s*$", ""));
        }
        return type == null ? "Misc. Application" : type;
    }

    @Transactional
    public CaseDto update(Long id, CaseRequest req, Long userId) {

        Case c = findOwned(id, userId);

        boolean wasCorporatePanel = isCorporatePanel(c);
        boolean wasClosed = CaseStatuses.isClosed(c.getStatus());
        boolean wasWithdrawn = CaseStatuses.isWithdrawn(c.getStatus());

        if (req.getTitle()       != null) c.setTitle(CaseText.normalizeTitle(req.getTitle()));
        boolean wasJuvenile = courtService.isJuvenileJusticeBoard(c);
        Court previousPlace = c.getCourtPlace();
        if (req.getCourt()       != null) applyCourt(c, req.getCourt(), req.getDistrict());
        applyCourtNo(c, req, previousPlace);

        boolean juvenile = courtService.isJuvenileJusticeBoard(c);

        if (req.getCaseNo() != null) {
            String newNo = CaseText.normalizeCaseNo(blankToNull(req.getCaseNo()));
            if (newNo != null && !newNo.equalsIgnoreCase(c.getCaseNo() == null ? "" : c.getCaseNo())
                    && caseRepo.existsByUser_IdAndCaseNoIgnoreCase(userId, newNo)) {
                throw new IllegalArgumentException("You already have a case with case number \"" + newNo + "\"");
            }
            c.setCaseNo(newNo);
        }
        if (!juvenile && !req.idsOptional && (c.getCaseNo() == null || c.getCaseNo().isBlank())) {
            throw new IllegalArgumentException(CASE_NO_REQUIRED);
        }

        if (juvenile) {
            c.setCnrNo(null);
            c.setCauseListNo(null);
            c.setListingDate(null);
        } else if (req.getCnrNo() != null) {
            if (req.idsOptional && blankToNull(req.getCnrNo()) == null) {
                c.setCnrNo(null);
            } else {
                String newCnr = requireCnr(req.getCnrNo());
                if (!newCnr.equalsIgnoreCase(c.getCnrNo() == null ? "" : c.getCnrNo())) assertCnrFree(newCnr, userId);
                c.setCnrNo(newCnr);
            }
        } else if (wasJuvenile) {
            throw new IllegalArgumentException(CNR_REQUIRED);
        }
        if (req.getStatus()      != null) c.setStatus(req.getStatus());
        if (req.getDescription() != null) c.setDescription(req.getDescription());
        applyClassification(c, req);
        applyFilingAndParties(c, req);
        applyOpponents(c, req.getOpponents());
        applyNonClients(c, req.getNonClients());
        if (req.getNextHearing() != null) {
            LocalDate nextHearing = parseDate("Next hearing date", req.getNextHearing());

            if (!Objects.equals(nextHearing, c.getNextHearing())) {
                hearingDays.assertAllowed(nextHearing, userId, c.getId());
                if (nextHearing != null) hearingService.recordHeard(c, c.getNextHearing(), userId);
                hearingService.keepCauseListNo(c, userId);
                c.setCauseListNo(null);
                c.setListingDate(null);
            }
            c.setNextHearing(nextHearing);

            if (nextHearing != null) hearingService.recordHeard(c, nextHearing, userId);
        }

        if (CaseStatuses.isWithdrawn(c.getStatus()) && c.getNextHearing() != null) {
            if (!wasWithdrawn) {
                hearingService.recordWithdrawn(c, c.getNextHearing(), userId);
            }
            c.setNextHearing(null);
            c.setCauseListNo(null);
            c.setListingDate(null);
        }

        if (wasWithdrawn && !CaseStatuses.isWithdrawn(c.getStatus())) {
            if (CaseStatuses.isClosed(c.getStatus())) {
                hearingService.clearWithdrawn(c.getId(), userId);
            } else {
                LocalDate restored = hearingService.reopenFromWithdrawn(c.getId(), userId);
                if (restored != null && c.getNextHearing() == null) {
                    c.setNextHearing(restored);
                }
            }
        }

        if (req.getClientId() != null && (c.getClient() == null || !req.getClientId().equals(c.getClient().getId()))) {
            c.setClient(ownedClient(req.getClientId(), userId));
        }

        if (req.getAdditionalClientIds() != null) {
            c.getAdditionalClients().clear();
            c.getAdditionalClients().addAll(
                    resolveAdditionalClients(req.getAdditionalClientIds(), c.getClient() == null ? null : c.getClient().getId(), userId));
        }

        applyClientSubTypes(c, req.getClientSubTypes());
        applyClientCaseNames(c, req.getClientCaseNames());

        syncFileNumber(c, req, userId, wasCorporatePanel, wasClosed);
        applyEditedFileNo(c, req, userId, wasCorporatePanel);

        FeeMapper.applyFeeFields(c, req);
        clearStageWhenClosed(c);

        Case saved = caseRepo.save(c);
        return toDto(saved);
    }

    @Transactional
    public List<CaseDto> exchangeFileNumber(Long id, int seq, Long userId) {
        return fileNumbers.exchange(id, userId, seq).stream().map(this::toDto).toList();
    }

    @Transactional
    public CaseDto changeFileNumber(Long id, int seq, Long userId) {
        return toDto(fileNumbers.change(id, userId, seq));
    }

    @Transactional
    public void delete(Long id, Long userId) {
        Case c = findOwned(id, userId);

        documentService.deleteAllForCase(c.getId());
        miscApplicationRepo.deleteByLegalCase_Id(c.getId());
        hearingRepo.deleteByLegalCase_Id(c.getId());

        c.setStatus(CaseStatuses.DECIDED);
        c.setNextHearing(null);
        c.setCauseListNo(null);
        c.setListingDate(null);
        c.setDeleted(true);
        c.setDeletedAt(LocalDateTime.now());
        caseRepo.save(c);
    }

    private void numberNewCase(Case c, CaseRequest req, Long userId) {

        String typed = blankToNull(req.getFileNo());

        if (isCorporatePanel(c)) {
            c.setFileNo(typed);
            c.setFileSeq(null);
            return;
        }

        if (typed != null) {
            applyTypedFileNo(c, typed, userId, Boolean.TRUE.equals(req.getExchangeFileNo()));
            return;
        }

        if (Boolean.TRUE.equals(req.getNoFileNumber())) {
            c.setFileNo(null);
            c.setFileSeq(null);
            return;
        }

        fileNumbers.assign(c, userId, req.getFileSeq());
    }

    private void applyTypedFileNo(Case c, String typed, Long userId, boolean exchange) {

        Integer seq = plainFileSeq(typed);

        if (seq == null) {
            c.setFileNo(typed);
            c.setFileSeq(null);
            return;
        }

        fileNumbers.assignTypedOrExchange(c, userId, seq, exchange);
    }

    static Integer plainFileSeq(String text) {
        if (text == null) return null;

        String t = text.trim();
        if (!t.matches("[1-9][0-9]{0,8}")) return null;

        return Integer.valueOf(t);
    }

    private void applyEditedFileNo(Case c, CaseRequest req, Long userId, boolean wasCorporatePanel) {

        if (req.getFileNo() == null) return;

        String typed = blankToNull(req.getFileNo());

        if (isCorporatePanel(c)) {
            c.setFileNo(typed);
            c.setFileSeq(null);
            return;
        }

        if (wasCorporatePanel || typed == null) return;
        if (typed.equals(c.getFileNo())) return;

        applyTypedFileNo(c, typed, userId, Boolean.TRUE.equals(req.getExchangeFileNo()));
    }

    private void syncFileNumber(Case c, CaseRequest req, Long userId,
                                boolean wasCorporatePanel, boolean wasClosed) {

        if (isCorporatePanel(c)) {
            c.setFileSeq(null);
            return;
        }

        if (Boolean.TRUE.equals(req.getNoFileNumber()) && plainBlank(req.getFileNo())) {
            c.setFileNo(null);
            c.setFileSeq(null);
            return;
        }

        Integer current = c.getFileSeq();

        boolean needsFirstNumber = current == null && (wasCorporatePanel || req.getFileSeq() != null);

        boolean reopenedIntoClash = current != null
                && wasClosed && !CaseStatuses.isClosed(c.getStatus())
                && caseRepo.countOpenHolders(userId, current, c.getId()) > 0;

        if (needsFirstNumber) {
            Integer typedSeq = wasCorporatePanel ? null : plainFileSeq(req.getFileNo());

            if (typedSeq != null) fileNumbers.assignTypedOrExchange(c, userId, typedSeq, Boolean.TRUE.equals(req.getExchangeFileNo()));
            else fileNumbers.assign(c, userId, req.getFileSeq());
        } else if (reopenedIntoClash) {
            fileNumbers.assign(c, userId, null);
        } else if (current != null) {
            c.setFileNo(String.valueOf(current));
        }
    }

    private static boolean plainBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private boolean isCorporatePanel(Case c) {
        if (isPanelClient(c.getClient())) return true;

        return c.getAdditionalClients() != null
                && c.getAdditionalClients().stream().anyMatch(this::isPanelClient);
    }

    private boolean isPanelClient(Client client) {
        return client != null && client.getCustomLabel() == Client.CustomLabel.CORPORATE_PANEL;
    }

    private void applyCourt(Case c, String court, String district) {
        c.setCourtPlace(courtService.placeOf(court, district));
    }

    private void applyCourtNo(Case c, CaseRequest req, Court previousPlace) {
        if (req.getCourtNo() == null) return;

        boolean samePlace = previousPlace != null && c.getCourtPlace() != null
                && previousPlace.getId().equals(c.getCourtPlace().getId());
        String current = c.getCourtNo() == null ? "" : c.getCourtNo().trim();
        String curB = c.getBuilding() == null ? "" : c.getBuilding().trim();
        String curF = c.getFloor() == null ? "" : c.getFloor().trim();
        boolean sameRoom = req.getBuilding() == null
                || (req.getBuilding().trim().equalsIgnoreCase(curB)
                    && (req.getFloor() == null || req.getFloor().trim().equalsIgnoreCase(curF)));
        if (samePlace && req.getCourtNo().trim().equalsIgnoreCase(current) && sameRoom) return;

        setRoom(c, req);
    }

    private void setRoom(Case c, CaseRequest req) {
        Court room = courtService.requireRoom(c.getCourtPlace(), req.getCourtNo(), req.getBuilding(), req.getFloor());
        c.setCourtNo(room == null ? null : room.getCourtNo());
        c.setBuilding(room == null || room.getBuilding().isEmpty() ? null : room.getBuilding());
        c.setFloor(room == null || room.getFloor().isEmpty() ? null : room.getFloor());
    }

    private Long resolvePoliceStationId(Case c) {
        String name = c.getPoliceStation();
        if (name == null || name.isBlank()) return null;

        List<Long> ids = policeStationRepo.idsByName(name.trim());
        if (ids.size() == 1) return ids.get(0);
        if (ids.size() > 1 && c.getCourtPlace() != null) {
            List<Long> inCourt = policeStationRepo.idsByNameAndCourt(name.trim(), c.getCourtPlace().getCourt());
            if (inCourt.size() == 1) return inCourt.get(0);
        }

        if (ids.isEmpty()) {
            String key = CaseText.nameKey(name);
            if (key.isEmpty()) return null;
            List<Long> byKey = policeStationRepo.idsByNameKey(key);
            if (byKey.size() == 1) return byKey.get(0);
            if (byKey.size() > 1 && c.getCourtPlace() != null) {
                List<Long> inCourt = policeStationRepo.idsByNameKeyAndCourt(key, c.getCourtPlace().getCourt());
                if (inCourt.size() == 1) return inCourt.get(0);
            }
        }
        return null;
    }

    private void applyClassification(Case c, CaseRequest req) {

        if (req.getCaseNature()   != null) c.setCaseNature(CaseCatalog.canonicalNature(req.getCaseNature()));
        if (req.getReliefSought() != null) c.setReliefSought(blankToNull(req.getReliefSought()));
        if (req.getCaseType()     != null) c.setCaseType(blankToNull(req.getCaseType()));

        if (req.getFirNo()         != null) c.setFirNo(blankToNull(CaseText.normalizeFirNo(req.getFirNo())));
        if (req.getFirSection()    != null) c.setFirSection(blankToNull(CaseText.cleanActs(req.getFirSection())));
        if (req.getPoliceStation() != null) c.setPoliceStation(blankToNull(req.getPoliceStation()));

        if (!CaseCatalog.isPoliceChallan(c.getReliefSought())) {
            c.setFirNo(null);
            c.setFirSection(null);
            c.setPoliceStation(null);
        }
        c.setPoliceStationId(resolvePoliceStationId(c));

        if (req.getChequeNo()       != null) c.setChequeNo(blankToNull(req.getChequeNo()));
        if (req.getChequeDate()     != null) c.setChequeDate(parseDate("Cheque date", req.getChequeDate()));
        if (req.getMemoDate()       != null) c.setMemoDate(parseDate("Memo date", req.getMemoDate()));
        if (req.getBouncingReason() != null) c.setBouncingReason(blankToNull(req.getBouncingReason()));
        if (req.getClaimAmount()    != null) c.setClaimAmount(parseClaimAmount(req.getClaimAmount()));
        if (req.getNoticeDate()     != null) c.setNoticeDate(parseDate("Notice date", req.getNoticeDate()));

        if (!CaseCatalog.isNiAct138Complaint(c.getCaseType())) {
            c.setChequeNo(null);
            c.setChequeDate(null);
            c.setMemoDate(null);
            c.setBouncingReason(null);
            c.setClaimAmount(null);
            c.setNoticeDate(null);
        }
    }

    private void applyFilingAndParties(Case c, CaseRequest req) {

        if (req.getFilingDate() != null) c.setFilingDate(parseDate("Filing date", req.getFilingDate()));
        if (req.getClientSide() != null) c.setClientSide(CaseCatalog.canonicalSide(req.getClientSide()));

        if (req.getCaseStage()      != null) c.setCaseStage(blankToNull(CaseText.normalizeStage(req.getCaseStage())));
        if (req.getActsSections()   != null) c.setActsSections(blankToNull(CaseText.cleanActs(req.getActsSections())));
        if (req.getDisposalNature() != null) c.setDisposalNature(blankToNull(req.getDisposalNature()));
        if (req.getRegistrationDate()  != null) c.setRegistrationDate(optionalDate("Registration date", req.getRegistrationDate()));
        if (req.getFirstHearingDate()  != null) c.setFirstHearingDate(optionalDate("First hearing date", req.getFirstHearingDate()));
        if (req.getDecisionDate()      != null) c.setDecisionDate(optionalDate("Decision date", req.getDecisionDate()));
    }

    private LocalDate optionalDate(String label, String text) {
        return text.isBlank() ? null : parseDate(label, text);
    }

    private static final int MAX_PARTIES = 25;

    private void applyOpponents(Case c, List<CasePartyRequest> requested) {
        if (requested == null) return;
        checkPartyCount(requested, "opposite parties");

        c.getOpponents().clear();
        for (CasePartyRequest r : requested) {
            CaseOpponent o = new CaseOpponent();
            fillParty(o, r, "Opposite party");
            o.setLegalCase(c);
            c.getOpponents().add(o);
        }
    }

    private void applyNonClients(Case c, List<CasePartyRequest> requested) {
        if (requested == null) return;
        checkPartyCount(requested, "non-client parties");

        Set<String> alreadySaved = new HashSet<>();
        for (CaseNonClient old : c.getNonClients()) {
            if (old.getSubType() != null) alreadySaved.add(old.getSubType().toLowerCase());
        }

        c.getNonClients().clear();
        for (CasePartyRequest r : requested) {
            CaseNonClient n = new CaseNonClient();
            fillParty(n, r, "Party");

            String wanted = blankToNull(r.getSubType());
            String saved = wanted != null && alreadySaved.contains(wanted.toLowerCase()) ? wanted : null;
            n.setSubType(canonicalSubType(wanted, saved));

            n.setLegalCase(c);
            c.getNonClients().add(n);
        }
    }

    private void checkPartyCount(List<CasePartyRequest> requested, String what) {
        if (requested.size() > MAX_PARTIES) {
            throw new IllegalArgumentException("A case can have at most " + MAX_PARTIES + " " + what);
        }
    }

    private void fillParty(CaseParty target, CasePartyRequest r, String label) {
        String name = blankToNull(r.getName());
        if (name == null) throw new IllegalArgumentException(label + " name is required");

        target.setName(name);
        target.setFatherName(blankToNull(r.getFatherName()));
        target.setAddress(blankToNull(r.getAddress()));
        target.setPhone(blankToNull(r.getPhone()));
    }

    private LocalDate parseDate(String label, String raw) {
        if (raw == null || raw.isBlank()) return null;

        try {
            return LocalDate.parse(raw.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException(label + " must be a valid date (yyyy-MM-dd)");
        }
    }

    private BigDecimal parseClaimAmount(String raw) {
        if (raw == null || raw.isBlank()) return null;

        try {
            BigDecimal amount = new BigDecimal(raw.trim());
            if (amount.signum() < 0) throw new IllegalArgumentException("Claim amount cannot be negative");
            return amount;
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Claim amount must be a number");
        }
    }

    private CaseDto toDto(Case c) {
        return withJudge(CaseDto.from(c, documentService.listForOwnedCase(c.getId())),
                judgeService.judgeMatchesFor(List.of(c)).get(c.getId()));
    }

    private CaseDto withJudge(CaseDto dto, JudgeCourtNoDto judge) {
        if (judge == null) return dto;
        dto.setJudgeName(judge.judgeName());
        dto.setVcLink(judge.virtualCourtLink() == null || judge.virtualCourtLink().isBlank() ? null : judge.virtualCourtLink().trim());
        return dto;
    }

    private void applyClientSubTypes(Case c, Map<Long, String> requested) {

        Set<Long> onCase = new HashSet<>();
        if (c.getClient() != null) onCase.add(c.getClient().getId());
        c.getAdditionalClients().forEach(x -> onCase.add(x.getId()));

        Map<Long, String> current = c.getClientSubTypes();
        current.keySet().removeIf(id -> !onCase.contains(id));

        if (requested == null) return;

        requested.forEach((clientId, value) -> {
            if (clientId == null || !onCase.contains(clientId)) return;

            String subType = canonicalSubType(value, current.get(clientId));
            if (subType == null) current.remove(clientId);
            else current.put(clientId, subType);
        });
    }

    private void applyClientCaseNames(Case c, Map<Long, String> requested) {
        Map<Long, String> current = c.getClientCaseNames();

        Map<Long, String> ownNames = new HashMap<>();
        if (c.getClient() != null) ownNames.put(c.getClient().getId(), c.getClient().getName());
        c.getAdditionalClients().forEach(x -> ownNames.put(x.getId(), x.getName()));

        current.keySet().removeIf(id -> !ownNames.containsKey(id));
        if (requested == null) return;

        requested.forEach((clientId, value) -> {
            if (clientId == null || !ownNames.containsKey(clientId)) return;
            String name = value == null ? "" : value.trim().replaceAll("\\s+", " ");
            if (name.length() > 255) throw new IllegalArgumentException("A name can be at most 255 characters");
            String own = ownNames.get(clientId);
            if (name.isEmpty() || (own != null && own.trim().equalsIgnoreCase(name))) current.remove(clientId);
            else current.put(clientId, name);
        });
    }

    private String canonicalSubType(String value, String alreadySaved) {
        if (value == null || value.isBlank()) return null;

        String wanted = value.trim();
        String known = options.canonical("CLIENT_SUBTYPE", wanted);
        if (known != null) return known;
        if (alreadySaved != null && alreadySaved.equalsIgnoreCase(wanted)) return alreadySaved;
        throw new IllegalArgumentException("Invalid client sub-type \"" + wanted + "\"");
    }

    private Client ownedClient(Long clientId, Long userId) {
        Client client = clientRepo.findById(clientId)
                .orElseThrow(() -> new RuntimeException("Client not found"));

        if (!client.getUser().getId().equals(userId)) throw new RuntimeException("Forbidden");
        return client;
    }

    private List<Client> resolveAdditionalClients(List<Long> ids, Long primaryClientId, Long userId) {
        if (ids == null || ids.isEmpty()) return new ArrayList<>();

        Set<Long> unique = new LinkedHashSet<>(ids);
        unique.remove(primaryClientId);

        List<Client> clients = new ArrayList<>();
        for (Long id : unique) clients.add(ownedClient(id, userId));
        return clients;
    }

    private Case findOwned(Long id, Long userId) {
        Case c = caseRepo.findById(id).orElseThrow(() -> new RuntimeException("Case not found"));
        if (!c.getUser().getId().equals(userId)) throw new RuntimeException("Forbidden");
        return c;
    }
}
