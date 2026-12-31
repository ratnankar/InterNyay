package com.internyay.service;

import com.internyay.dto.DocumentDto;
import com.internyay.entity.Case;
import com.internyay.entity.Client;
import com.internyay.entity.DocumentMeta;
import com.internyay.entity.DocumentText;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.ClientRepository;
import com.internyay.repository.DocumentRepository;
import com.internyay.repository.DocumentTextRepository;
import com.internyay.repository.MiscApplicationRepository;
import com.internyay.storage.FileStorage;
import com.internyay.storage.StorageCleaner;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DocumentService {

    private final DocumentRepository docRepo;
    private final FileStorage storage;
    private final StorageCleaner cleaner;
    private final CaseRepository caseRepo;
    private final ClientRepository clientRepo;
    private final MiscApplicationRepository miscRepo;
    private final DocumentTextRepository textRepo;

    private static final int MAX_TEXT = 2_000_000;

    public record ScanMeta(String uploadId, int pageCount, String ocrStatus, String ocrLanguage, Double ocrConfidence) {
    }

    public List<DocumentDto> listForCase(Long caseId, Long userId) {
        Case legalCase = caseRepo.findById(caseId)
                .orElseThrow(() -> new NoSuchElementException("Case not found"));
        if (legalCase.getUser() == null || !legalCase.getUser().getId().equals(userId)) {
            throw new NoSuchElementException("Case not found");
        }
        return listForOwnedCase(caseId);
    }

    private List<DocumentDto> withMiscNames(List<DocumentDto> docs) {
        Set<Long> ids = docs.stream().map(d -> d.miscApplicationId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (ids.isEmpty()) return docs;

        Map<Long, String> names = new HashMap<>();
        miscRepo.findAllById(ids).forEach(a -> names.put(a.getId(), a.getApplicationType()));
        docs.forEach(d -> { if (d.miscApplicationId != null) d.miscApplicationName = names.get(d.miscApplicationId); });
        return docs;
    }

    public List<DocumentDto> listForClient(Long clientId, Long userId) {
        Client client = clientRepo.findById(clientId)
                .orElseThrow(() -> new NoSuchElementException("Client not found"));
        if (client.getUser() == null || !client.getUser().getId().equals(userId)) {
            throw new NoSuchElementException("Client not found");
        }
        return listForOwnedClient(clientId);
    }

    public List<DocumentDto> listForOwnedCase(Long caseId) {
        return withMiscNames(docRepo.findByCaseIdOrderByUploadedAtDesc(caseId)
                .stream().map(DocumentDto::from).collect(Collectors.toList()));
    }

    public List<DocumentDto> listForOwnedClient(Long clientId) {
        return docRepo.findByClientIdOrderByUploadedAtDesc(clientId)
                .stream().map(DocumentDto::from).collect(Collectors.toList());
    }

    public List<DocumentDto> listForOwnedMiscApplication(Long miscApplicationId) {
        return docRepo.findByMiscApplicationIdOrderByUploadedAtAsc(miscApplicationId)
                .stream().map(DocumentDto::from).collect(Collectors.toList());
    }

    public Map<Long, List<DocumentDto>> mapByMiscApplicationIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return Map.of();
        return docRepo.findByMiscApplicationIdIn(ids).stream()
                .sorted(Comparator.comparing(DocumentMeta::getUploadedAt,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .map(DocumentDto::from)
                .collect(Collectors.groupingBy(d -> d.miscApplicationId, LinkedHashMap::new, Collectors.toList()));
    }

    public List<DocumentDto> listForOwnedMediation(Long mediationId) {
        return docRepo.findByMediationIdOrderByUploadedAtAsc(mediationId)
                .stream().map(DocumentDto::from).collect(Collectors.toList());
    }

    public Map<Long, List<DocumentDto>> mapByMediationIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return Map.of();
        return docRepo.findByMediationIdIn(ids).stream()
                .sorted(Comparator.comparing(DocumentMeta::getUploadedAt,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .map(DocumentDto::from)
                .collect(Collectors.groupingBy(d -> d.mediationId, LinkedHashMap::new, Collectors.toList()));
    }

    public List<DocumentDto> listForUser(Long userId) {
        return withMiscNames(docRepo.findByUserIdAndMediationIdIsNullOrderByUploadedAtDesc(userId)
                .stream().map(DocumentDto::from).collect(Collectors.toList()));
    }

    public List<DocumentDto> listForAdvocate(Long userId) {
        return docRepo.findByUserIdAndCaseIdIsNullAndClientIdIsNullAndMediationIdIsNullOrderByUploadedAtDesc(userId)
                .stream().map(DocumentDto::from).collect(Collectors.toList());
    }

    public Map<Long, List<DocumentDto>> mapByCaseIds(Collection<Long> caseIds) {
        if (caseIds == null || caseIds.isEmpty()) return Map.of();
        List<DocumentDto> all = withMiscNames(docRepo.findByCaseIdIn(caseIds).stream()
                .map(DocumentDto::from)
                .collect(Collectors.toList()));
        return all.stream().collect(Collectors.groupingBy(d -> d.caseId));
    }

    public DocumentDto uploadForCase(Long caseId, MultipartFile file,
                                     String name, String type, Long userId) throws IOException {

        Case legalCase = caseRepo.findById(caseId)
                .orElseThrow(() -> new NoSuchElementException("Case not found"));

        if (!legalCase.getUser().getId().equals(userId)) {
            throw new SecurityException("Forbidden");
        }

        return store(file, name, type, caseId, null, userId);
    }

    public DocumentDto uploadForClient(Long clientId, MultipartFile file,
                                       String name, String type, Long userId) throws IOException {

        Client client = clientRepo.findById(clientId)
                .orElseThrow(() -> new NoSuchElementException("Client not found"));

        if (!client.getUser().getId().equals(userId)) {
            throw new SecurityException("Forbidden");
        }

        return store(file, name, type, null, clientId, userId);
    }

    public DocumentDto uploadForAdvocate(MultipartFile file, String name, String type, Long userId)
            throws IOException {

        if (type != null && type.startsWith("Evidence - ")) {
            throw new IllegalArgumentException("Evidence must be attached to a case or client");
        }

        return store(file, name, type, null, null, userId);
    }

    public DocumentDto store(MultipartFile file, String name, String type,
                             Long caseId, Long clientId, Long userId) throws IOException {
        return store(file, name, type, caseId, clientId, null, null, null, userId);
    }

    public DocumentDto storeForMiscApplication(MultipartFile file, String name, String type,
                                               Long caseId, Long miscApplicationId, String miscRole,
                                               Long userId) throws IOException {
        return store(file, name, type, caseId, null, miscApplicationId, miscRole, null, userId);
    }

    public DocumentDto storeForMediation(MultipartFile file, String name, String type,
                                         Long mediationId, Long userId) throws IOException {
        return store(file, name, type, null, null, null, null, mediationId, userId);
    }

    private DocumentDto store(MultipartFile file, String name, String type,
                              Long caseId, Long clientId,
                              Long miscApplicationId, String miscRole, Long mediationId, Long userId) throws IOException {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("File is empty");
        }

        String original = (file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank())
                ? cut(file.getOriginalFilename(), 512)
                : "document";

        String key = FileStorage.newKey("documents");
        try (InputStream in = file.getInputStream()) {
            storage.put(key, in, file.getSize(), file.getContentType());
        }

        cleaner.deleteOnRollback(key);

        DocumentMeta meta = DocumentMeta.builder()
                .name(cut((name == null || name.isBlank()) ? original : name, 512))
                .type(cut((type == null || type.isBlank()) ? "Other" : type, 255))
                .fileName(original)
                .mimeType(cut(file.getContentType(), 255))
                .sizeBytes(file.getSize())
                .storageKey(key)
                .caseId(caseId)
                .clientId(clientId)
                .miscApplicationId(miscApplicationId)
                .miscRole(miscRole)
                .mediationId(mediationId)
                .userId(userId)
                .uploadedAt(LocalDateTime.now())
                .build();

        try {
            return DocumentDto.from(docRepo.save(meta));
        } catch (RuntimeException e) {
            storage.delete(key);
            throw e;
        }
    }

    public DocumentDto storeBytes(byte[] content, String fileName, String mimeType, String name, String type,
                                  Long caseId, Long clientId, Long userId) {

        if (content == null || content.length == 0) {
            throw new IllegalArgumentException("File is empty");
        }

        String original = (fileName != null && !fileName.isBlank()) ? cut(fileName, 512) : "document";

        String key = FileStorage.newKey("documents");
        storage.put(key, new java.io.ByteArrayInputStream(content), content.length, mimeType);

        cleaner.deleteOnRollback(key);

        DocumentMeta meta = DocumentMeta.builder()
                .name(cut((name == null || name.isBlank()) ? original : name, 512))
                .type(cut((type == null || type.isBlank()) ? "Other" : type, 255))
                .fileName(original)
                .mimeType(cut(mimeType, 255))
                .sizeBytes(content.length)
                .storageKey(key)
                .caseId(caseId)
                .clientId(clientId)
                .userId(userId)
                .uploadedAt(LocalDateTime.now())
                .build();

        try {
            return DocumentDto.from(docRepo.save(meta));
        } catch (RuntimeException e) {
            storage.delete(key);
            throw e;
        }
    }

    @Transactional
    public DocumentDto storeScan(byte[] pdf, String fileName, String name, String type,
                                 Long caseId, Long clientId, Long userId, ScanMeta scan, String text) {

        if (pdf == null || pdf.length == 0) {
            throw new IllegalArgumentException("File is empty");
        }

        String key = FileStorage.newKey("documents");
        storage.put(key, new java.io.ByteArrayInputStream(pdf), pdf.length, "application/pdf");
        cleaner.deleteOnRollback(key);

        DocumentMeta meta = DocumentMeta.builder()
                .name(cut(name, 512))
                .type(cut(type, 255))
                .fileName(cut(fileName, 512))
                .mimeType("application/pdf")
                .sizeBytes(pdf.length)
                .storageKey(key)
                .caseId(caseId)
                .clientId(clientId)
                .userId(userId)
                .uploadedAt(LocalDateTime.now())
                .source("MOBILE_SCAN")
                .pageCount(scan.pageCount())
                .clientUploadId(scan.uploadId())
                .ocrStatus(scan.ocrStatus())
                .ocrLanguage(scan.ocrLanguage())
                .ocrConfidence(scan.ocrConfidence())
                .build();

        try {
            DocumentMeta saved = docRepo.save(meta);
            if (text != null && !text.isBlank()) {
                textRepo.save(new DocumentText(saved.getId(), text, LocalDateTime.now()));
            }
            return DocumentDto.from(saved);
        } catch (RuntimeException e) {
            storage.delete(key);
            throw e;
        }
    }

    public String getText(String id, Long userId) {
        DocumentMeta meta = getMeta(id);
        checkOwner(meta, userId);
        return textRepo.findById(id).map(DocumentText::getText).orElse("");
    }

    @Transactional
    public DocumentDto updateText(String id, String text, Long userId) {
        DocumentMeta meta = getMeta(id);
        checkOwner(meta, userId);

        String value = text == null ? "" : text;
        if (value.length() > MAX_TEXT) {
            throw new IllegalArgumentException("Text is too long");
        }

        if (value.isBlank()) {
            textRepo.deleteById(id);
            meta.setOcrStatus("NONE");
        } else {
            textRepo.save(new DocumentText(id, value, LocalDateTime.now()));
            meta.setOcrStatus("DONE");
        }
        return DocumentDto.from(docRepo.save(meta));
    }

    public Page<DocumentDto> searchScans(Long userId, String q, Long caseId, Long clientId, String type,
                                         LocalDate from, LocalDate to, int page, int size) {

        String term = q == null ? "" : q.trim().toLowerCase().replace("%", "").replace("_", "");
        String pattern = term.isEmpty() ? null : "%" + term + "%";
        String docType = type == null || type.isBlank() ? null : type.trim();

        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "uploadedAt"));

        return docRepo.searchScans(userId, pattern, caseId, clientId, docType,
                        from == null ? null : from.atStartOfDay(),
                        to == null ? null : to.plusDays(1).atStartOfDay(),
                        pageable)
                .map(DocumentDto::from);
    }

    public void setOrderSeq(String id, Integer orderSeq, java.time.LocalDate orderDate) {
        DocumentMeta meta = getMeta(id);
        meta.setOrderSeq(orderSeq);
        meta.setOrderDate(orderDate);
        docRepo.save(meta);
    }

    public DocumentMeta getMeta(String id) {
        return docRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Document not found"));
    }

    public InputStream getBinary(String id, Long userId) {

        DocumentMeta meta = getMeta(id);
        checkOwner(meta, userId);

        return storage.open(meta.getStorageKey());
    }

    public DocumentDto rename(String id, String name, Long userId) {

        DocumentMeta meta = getMeta(id);
        checkOwner(meta, userId);

        String clean = name == null ? "" : name.trim().replaceAll("\\s+", " ");
        if (clean.isEmpty()) {
            throw new IllegalArgumentException("Document name is required");
        }

        meta.setName(cut(clean, 512));
        return DocumentDto.from(docRepo.save(meta));
    }

    public void delete(String id, Long userId) {

        DocumentMeta meta = getMeta(id);
        checkOwner(meta, userId);

        docRepo.delete(meta);
        cleaner.deleteAfterCommit(Collections.singletonList(meta.getStorageKey()));
    }

    @org.springframework.transaction.annotation.Transactional
    public void deleteAllForCase(Long caseId) {
        remove(docRepo.findByCaseIdOrderByUploadedAtDesc(caseId));
    }

    @org.springframework.transaction.annotation.Transactional
    public void retypeMiscDocuments(Long miscApplicationId, String miscRole, String type) {
        for (DocumentMeta d : docRepo.findByMiscApplicationIdOrderByUploadedAtAsc(miscApplicationId)) {
            if (miscRole.equals(d.getMiscRole()) && !type.equals(d.getType())) {
                d.setType(type);
                docRepo.save(d);
            }
        }
    }

    @org.springframework.transaction.annotation.Transactional
    public void moveMiscDocumentsToCase(Long miscApplicationId, Long caseId) {
        for (DocumentMeta d : docRepo.findByMiscApplicationIdOrderByUploadedAtAsc(miscApplicationId)) {
            d.setCaseId(caseId);
            docRepo.save(d);
        }
    }

    @org.springframework.transaction.annotation.Transactional
    public void deleteAllForMiscApplication(Long miscApplicationId) {
        remove(docRepo.findByMiscApplicationIdOrderByUploadedAtAsc(miscApplicationId));
    }

    @org.springframework.transaction.annotation.Transactional
    public void deleteAllForMediation(Long mediationId) {
        remove(docRepo.findByMediationIdOrderByUploadedAtAsc(mediationId));
    }

    @org.springframework.transaction.annotation.Transactional
    public void deleteAllForClient(Long clientId) {
        remove(docRepo.findByClientIdOrderByUploadedAtDesc(clientId));
    }

    @org.springframework.transaction.annotation.Transactional
    public void deleteAllForUser(Long userId) {
        remove(docRepo.findByUserIdOrderByUploadedAtDesc(userId));
    }

    private void remove(List<DocumentMeta> docs) {
        if (docs.isEmpty()) return;
        docRepo.deleteAll(docs);
        cleaner.deleteAfterCommit(docs.stream().map(DocumentMeta::getStorageKey).toList());
    }

    private void checkOwner(DocumentMeta meta, Long userId) {
        if (userId != null && meta.getUserId() != null && !meta.getUserId().equals(userId)) {
            throw new SecurityException("Forbidden");
        }
    }

    private static String cut(String text, int max) {
        if (text == null) return null;
        return text.length() <= max ? text : text.substring(0, max);
    }
}
