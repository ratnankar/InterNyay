package com.internyay.service;

import com.internyay.entity.User;
import com.internyay.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AccountPurgeService {

    private final UserRepository userRepo;
    private final CaseRepository caseRepo;
    private final ClientRepository clientRepo;
    private final TaskRepository taskRepo;
    private final TaskCategoryRepository taskCategoryRepo;
    private final HearingRepository hearingRepo;
    private final WhatsAppMessageLogRepository whatsAppMessageLogRepo;
    private final NoHearingDateRepository noHearingDateRepo;
    private final HearingDayLimitRepository hearingDayLimitRepo;
    private final OfficeExpenseRepository officeExpenseRepo;
    private final DocumentService documentService;
    private final QrCodeService qrCodeService;
    private final CorporateAllotmentRepository corporateAllotmentRepo;
    private final CorporateSheetRepository corporateSheetRepo;
    private final com.internyay.storage.FileStorage storage;

    @Transactional
    public void purge(User advocate) {

        Long id = advocate.getId();

        for (User hired : userRepo.findByCorporate_IdOrderByNameAsc(id)) purge(hired);
        corporateAllotmentRepo.deleteByAdvocate_Id(id);
        corporateAllotmentRepo.deleteByCorporateId(id);
        List<String> sheetKeys = corporateSheetRepo.findByCorporateId(id).stream().map(p -> p.getStorageKey()).toList();
        corporateSheetRepo.deleteByCorporateId(id);

        List<User> associates = userRepo.findByAdvocate_IdOrderByCreatedAtDesc(id);

        documentService.deleteAllForUser(id);
        associates.forEach(a -> documentService.deleteAllForUser(a.getId()));

        hearingRepo.deleteByUser_Id(id);
        taskRepo.deleteByUser_Id(id);
        taskCategoryRepo.deleteByUser_Id(id);
        caseRepo.releaseKeysAndUndeleteAllOfUser(id);
        caseRepo.deleteByUser_Id(id);
        clientRepo.deleteByUser_Id(id);
        officeExpenseRepo.deleteByUser_Id(id);
        userRepo.deleteAll(associates);

        whatsAppMessageLogRepo.deleteByUserId(id);
        noHearingDateRepo.deleteByUserId(id);
        hearingDayLimitRepo.deleteByUserId(id);

        userRepo.delete(advocate);
        userRepo.flush();

        qrCodeService.deleteForUser(id);
        for (String key : sheetKeys) {
            try { storage.delete(key); } catch (RuntimeException ignored) { }
        }
        associates.forEach(a -> qrCodeService.deleteForUser(a.getId()));
    }
}
