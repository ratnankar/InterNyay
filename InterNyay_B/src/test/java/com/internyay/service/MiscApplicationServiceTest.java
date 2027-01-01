package com.internyay.service;

import com.internyay.dto.CaseDto;
import com.internyay.dto.CaseRequest;
import com.internyay.dto.MiscApplicationRequest;
import com.internyay.entity.Case;
import com.internyay.entity.MiscApplication;
import com.internyay.entity.User;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.MiscApplicationHearingRepository;
import com.internyay.repository.MiscApplicationRepository;
import com.internyay.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MiscApplicationServiceTest {

    private static final Long OWNER = 7L;
    private static final Long OTHER = 8L;

    @Mock MiscApplicationRepository repo;
    @Mock CaseRepository caseRepo;
    @Mock UserRepository userRepo;
    @Mock CaseService caseService;
    @Mock DocumentService documentService;
    @Mock HearingDayService hearingDays;
    @Mock MiscApplicationHearingRepository hearingRepo;
    @Mock com.internyay.repository.HearingRepository caseHearingRepo;

    private MiscApplicationService service;
    private MiscApplication app;

    @BeforeEach
    void setUp() {
        service = new MiscApplicationService(repo, caseRepo, userRepo, caseService, documentService, hearingDays, hearingRepo, caseHearingRepo);

        User owner = new User();
        owner.setId(OWNER);
        Case c = new Case();
        c.setId(3L);

        app = MiscApplication.builder().id(1L).legalCase(c).user(owner).applicationType("Bail Application").build();
        when(repo.findWithCaseById(1L)).thenReturn(Optional.of(app));
        when(repo.save(any(MiscApplication.class))).thenAnswer(i -> i.getArgument(0));
        when(documentService.listForOwnedMiscApplication(anyLong())).thenReturn(List.of());
        when(hearingRepo.findByMiscApplicationIdInOrderByHearingDateDesc(any())).thenReturn(List.of());
    }

    @Test
    void someoneElsesApplicationIsNotFound() {
        assertThatThrownBy(() -> service.get(1L, OTHER)).isInstanceOf(NoSuchElementException.class);
        assertThatThrownBy(() -> service.dispose(1L, null, "Allowed", OTHER)).isInstanceOf(NoSuchElementException.class);
        assertThatThrownBy(() -> service.delete(1L, OTHER)).isInstanceOf(NoSuchElementException.class);
    }

    @Test
    void disposingNeedsAnOutcomeAndKeepsItInAnyLetterCase() {
        assertThatThrownBy(() -> service.dispose(1L, null, null, OWNER)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.dispose(1L, null, "maybe", OWNER)).isInstanceOf(IllegalArgumentException.class);

        service.dispose(1L, "2026-10-19", "disallowed", OWNER);
        assertThat(app.getStatus()).isEqualTo(MiscApplication.DISPOSED_OFF);
        assertThat(app.getDisposalOutcome()).isEqualTo(MiscApplication.DISALLOWED);
        assertThat(app.getDisposedOn()).hasToString("2026-10-19");
    }

    @Test
    void anApplicationCanBeDisposedOffAsWithdrawn() {
        service.dispose(1L, "2026-10-19", "withdrawn", OWNER);

        assertThat(app.getStatus()).isEqualTo(MiscApplication.DISPOSED_OFF);
        assertThat(app.getDisposalOutcome()).isEqualTo(MiscApplication.WITHDRAWN);
    }

    @Test
    void reopeningClearsTheDisposal() {
        service.dispose(1L, "2026-10-19", "Allowed", OWNER);
        service.reopen(1L, OWNER);
        assertThat(app.getStatus()).isEqualTo(MiscApplication.PENDING);
        assertThat(app.getDisposedOn()).isNull();
        assertThat(app.getDisposalOutcome()).isNull();
    }

    @Test
    void renamingTheTypeRenamesTheApplicationFile() {
        MiscApplicationRequest req = new MiscApplicationRequest();
        req.setApplicationType("Stay Application");

        service.update(1L, req, OWNER);

        assertThat(app.getApplicationType()).isEqualTo("Stay Application");
        verify(documentService).retypeMiscDocuments(1L, "APPLICATION", "Stay Application");
    }

    @Test
    void aBadHearingDateIsRefused() {
        MiscApplicationRequest req = new MiscApplicationRequest();
        req.setApplicationType("Bail Application");
        req.setHearingDate("19-10-2026");

        assertThatThrownBy(() -> service.update(1L, req, OWNER)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void hearingDatesGroupTheCasesOfEachDate() {
        when(hearingRepo.caseIdsByDate(OWNER)).thenReturn(List.of(
                new Object[]{LocalDate.of(2026, 10, 21), 3L},
                new Object[]{LocalDate.of(2026, 10, 21), 4L},
                new Object[]{LocalDate.of(2026, 10, 25), 3L}));

        Map<String, List<Long>> byDate = service.hearingDates(OWNER);

        assertThat(byDate).containsOnlyKeys("2026-10-21", "2026-10-25");
        assertThat(byDate.get("2026-10-21")).containsExactly(3L, 4L);
        assertThat(byDate.get("2026-10-25")).containsExactly(3L);
    }

    private MiscApplicationRequest ownCaseEdit(String fileNo) {
        app.setCaseCreatedHere(true);
        when(caseRepo.findById(3L)).thenReturn(Optional.of(app.getLegalCase()));
        MiscApplicationRequest req = new MiscApplicationRequest();
        req.setApplicationType("Bail Application");
        req.setFileNo(fileNo);
        return req;
    }

    private CaseRequest savedCase() {
        ArgumentCaptor<CaseRequest> sent = ArgumentCaptor.forClass(CaseRequest.class);
        verify(caseService).update(eq(3L), sent.capture(), eq(OWNER));
        return sent.getValue();
    }

    @Test
    void aTypedFileNumberIsSavedOnTheApplicationsOwnCase() {
        service.update(1L, ownCaseEdit(" 42 "), OWNER);

        CaseRequest sent = savedCase();
        assertThat(sent.getFileNo()).isEqualTo("42");
        assertThat(sent.getNoFileNumber()).isFalse();
    }

    @Test
    void anEmptyFileNumberClearsIt() {
        service.update(1L, ownCaseEdit(""), OWNER);

        assertThat(savedCase().getNoFileNumber()).isTrue();
    }

    @Test
    void aMissingFileNumberIsLeftAsItIs() {
        service.update(1L, ownCaseEdit(null), OWNER);

        CaseRequest sent = savedCase();
        assertThat(sent.getFileNo()).isNull();
        assertThat(sent.getNoFileNumber()).isNull();
    }

    @Test
    void theFileNumberOfTheCaseIsShownOnTheApplication() {
        app.getLegalCase().setFileNo("42");

        assertThat(service.get(1L, OWNER).fileNo).isEqualTo("42");
    }

    @Test
    void anApplicationReadFromEcourtsKeepsItsLookupAndTheHearingOfTheCase() {
        Case own = app.getLegalCase();
        User owner = new User();
        owner.setId(OWNER);
        own.setUser(owner);
        own.setCnrNo("DLND020099992026");
        own.setStatus("Pending");
        own.setNextHearing(LocalDate.of(2027, 1, 9));
        when(caseRepo.findById(3L)).thenReturn(Optional.of(own));
        when(caseService.create(any(CaseRequest.class), eq(OWNER))).thenReturn(CaseDto.builder().id(3L).build());

        MiscApplicationRequest req = new MiscApplicationRequest();
        req.setCaseMode("NEW");
        req.setClientId(5L);
        req.setCaseTitle("Ramesh Kumar v. State");
        req.setCourt("Patiala House");
        req.setCnrNo("DLND020099992026");
        req.setApplicationType("Bail Application");
        req.setFileNo("42");
        req.setLookupToken("token");

        service.create(req, OWNER);

        ArgumentCaptor<CaseRequest> sent = ArgumentCaptor.forClass(CaseRequest.class);
        verify(caseService).create(sent.capture(), eq(OWNER));
        assertThat(sent.getValue().isCnrMode()).isTrue();
        assertThat(sent.getValue().isMiscOnly()).isTrue();
        assertThat(sent.getValue().getLookupToken()).isEqualTo("token");
        assertThat(sent.getValue().getFileNo()).isEqualTo("42");

        ArgumentCaptor<MiscApplication> saved = ArgumentCaptor.forClass(MiscApplication.class);
        verify(repo, atLeastOnce()).save(saved.capture());
        assertThat(saved.getValue().getHearingDate()).isEqualTo(LocalDate.of(2027, 1, 9));
        assertThat(saved.getValue().isPortalSynced()).isTrue();
        verify(hearingRepo, never()).save(any());
    }
}
