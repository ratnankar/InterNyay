package com.internyay.service;

import com.internyay.dto.MediationDisposeRequest;
import com.internyay.dto.MediationProceedRequest;
import com.internyay.dto.MediationRequest;
import com.internyay.entity.Case;
import com.internyay.entity.DocumentMeta;
import com.internyay.entity.Mediation;
import com.internyay.entity.MediationHearing;
import com.internyay.entity.User;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.MediationHearingRepository;
import com.internyay.repository.MediationRepository;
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
import java.time.LocalTime;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MediationServiceTest {

    private static final Long OWNER = 7L;
    private static final Long OTHER = 8L;
    private static final Long ID = 11L;

    @Mock MediationRepository repo;
    @Mock MediationHearingRepository hearingRepo;
    @Mock CaseRepository caseRepo;
    @Mock UserRepository userRepo;
    @Mock DocumentService documentService;

    private MediationService service;
    private Mediation mediation;
    private User owner;

    @BeforeEach
    void setUp() {
        service = new MediationService(repo, hearingRepo, caseRepo, userRepo, documentService);

        owner = new User();
        owner.setId(OWNER);

        mediation = Mediation.builder()
                .id(ID)
                .user(owner)
                .title("Family mediation")
                .hearingDate(LocalDate.now().minusDays(1))
                .hearingTime(LocalTime.of(10, 30))
                .status(Mediation.PENDING)
                .build();

        when(repo.findWithCaseById(ID)).thenReturn(Optional.of(mediation));
        when(repo.save(any(Mediation.class))).thenAnswer(inv -> inv.getArgument(0));
        when(hearingRepo.save(any(MediationHearing.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepo.getReferenceById(anyLong())).thenReturn(owner);
    }

    @Test
    void createWithoutCaseSavesTheMediationAndItsFirstHearing() {
        when(repo.save(any(Mediation.class))).thenAnswer(inv -> {
            Mediation m = inv.getArgument(0);
            m.setId(ID);
            return m;
        });

        service.create(new MediationRequest(null, "  Settlement talks ", "2026-12-20", "11:00"), OWNER);

        ArgumentCaptor<Mediation> saved = ArgumentCaptor.forClass(Mediation.class);
        verify(repo).save(saved.capture());
        assertThat(saved.getValue().getTitle()).isEqualTo("Settlement talks");
        assertThat(saved.getValue().getLegalCase()).isNull();
        assertThat(saved.getValue().getStatus()).isEqualTo(Mediation.PENDING);
        assertThat(saved.getValue().getHearingDate()).isEqualTo(LocalDate.of(2026, 12, 20));
        assertThat(saved.getValue().getHearingTime()).isEqualTo(LocalTime.of(11, 0));

        ArgumentCaptor<MediationHearing> first = ArgumentCaptor.forClass(MediationHearing.class);
        verify(hearingRepo).save(first.capture());
        assertThat(first.getValue().getMediationId()).isEqualTo(ID);
        assertThat(first.getValue().getHearingDate()).isEqualTo(LocalDate.of(2026, 12, 20));
    }

    @Test
    void createNeedsATime() {
        assertThatThrownBy(() -> service.create(new MediationRequest(null, "Talks", "2026-12-20", null), OWNER))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("time");
        verify(repo, never()).save(any(Mediation.class));
    }

    @Test
    void createRefusesTheCaseOfAnotherAdvocate() {
        User other = new User();
        other.setId(OTHER);
        Case foreign = new Case();
        foreign.setId(3L);
        foreign.setUser(other);
        when(caseRepo.findById(3L)).thenReturn(Optional.of(foreign));

        assertThatThrownBy(() -> service.create(new MediationRequest(3L, "Talks", "2026-12-20", "10:00"), OWNER))
                .isInstanceOf(NoSuchElementException.class);
        verify(repo, never()).save(any(Mediation.class));
    }

    @Test
    void someoneElsesMediationIsNotFound() {
        assertThatThrownBy(() -> service.get(ID, OTHER)).isInstanceOf(NoSuchElementException.class);
    }

    @Test
    void proceedIsRefusedBeforeTheMediationDate() {
        mediation.setHearingDate(LocalDate.now().plusDays(3));

        assertThatThrownBy(() -> service.proceed(ID,
                new MediationProceedRequest("Adv. Rao", LocalDate.now().plusDays(10).toString(), "15:00", null), OWNER))
                .isInstanceOf(IllegalArgumentException.class);
        verify(hearingRepo, never()).save(any(MediationHearing.class));
    }

    @Test
    void proceedRecordsTheMediatorTheNoteAndTheNextHearing() {
        MediationHearing held = MediationHearing.builder()
                .id(1L)
                .mediationId(ID)
                .hearingDate(mediation.getHearingDate())
                .hearingTime(LocalTime.of(10, 30))
                .build();
        when(hearingRepo.findByMediationIdAndHearingDate(ID, mediation.getHearingDate())).thenReturn(Optional.of(held));
        LocalDate next = LocalDate.now().plusDays(10);

        service.proceed(ID, new MediationProceedRequest(" Adv. Rao ", next.toString(), "15:00", "Parties agreed to meet again"), OWNER);

        assertThat(held.getMediatorName()).isEqualTo("Adv. Rao");
        assertThat(held.getNote()).isEqualTo("Parties agreed to meet again");
        assertThat(mediation.getHearingDate()).isEqualTo(next);
        assertThat(mediation.getHearingTime()).isEqualTo(LocalTime.of(15, 0));
        verify(hearingRepo, times(2)).save(any(MediationHearing.class));
    }

    @Test
    void proceedNeedsATimeForTheNextDate() {
        assertThatThrownBy(() -> service.proceed(ID,
                new MediationProceedRequest(null, LocalDate.now().plusDays(10).toString(), null, null), OWNER))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("time");
    }

    @Test
    void proceedNeedsAtLeastOneValue() {
        assertThatThrownBy(() -> service.proceed(ID, new MediationProceedRequest(null, null, null, null), OWNER))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void disposeNeedsSettledOrFailed() {
        assertThatThrownBy(() -> service.dispose(ID, new MediationDisposeRequest("Allowed", null), OWNER))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(mediation.getStatus()).isEqualTo(Mediation.PENDING);
    }

    @Test
    void disposeMarksTheOutcomeAndReopenClearsIt() {
        service.dispose(ID, new MediationDisposeRequest("settled", "2026-12-02"), OWNER);

        assertThat(mediation.getStatus()).isEqualTo(Mediation.DISPOSED_OFF);
        assertThat(mediation.getDisposalOutcome()).isEqualTo(Mediation.SETTLED);
        assertThat(mediation.getDisposedOn()).isEqualTo(LocalDate.of(2026, 12, 2));

        service.reopen(ID, OWNER);

        assertThat(mediation.getStatus()).isEqualTo(Mediation.PENDING);
        assertThat(mediation.getDisposalOutcome()).isNull();
        assertThat(mediation.getDisposedOn()).isNull();
    }

    @Test
    void aDisposedMediationCannotBeDisposedAgain() {
        mediation.setStatus(Mediation.DISPOSED_OFF);

        assertThatThrownBy(() -> service.dispose(ID, new MediationDisposeRequest("Failed", null), OWNER))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aDocumentOfAnotherMediationCannotBeRemoved() {
        DocumentMeta meta = DocumentMeta.builder().id("doc-1").name("Agreement").storageKey("k").mediationId(99L).build();
        when(documentService.getMeta("doc-1")).thenReturn(meta);

        assertThatThrownBy(() -> service.removeDocument(ID, "doc-1", OWNER)).isInstanceOf(NoSuchElementException.class);
        verify(documentService, never()).delete(anyString(), anyLong());
    }
}
