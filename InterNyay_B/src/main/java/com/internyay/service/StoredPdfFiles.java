package com.internyay.service;

import com.internyay.storage.FileStorage;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.NoSuchElementException;

@Service
@RequiredArgsConstructor
public class StoredPdfFiles {

    private final FileStorage storage;

    public String save(String folder, byte[] bytes) {
        String key = FileStorage.newKey(folder);
        storage.put(key, new java.io.ByteArrayInputStream(bytes), bytes.length, MediaType.APPLICATION_PDF_VALUE);
        return key;
    }

    public String save(String folder, MultipartFile file) {
        String key = FileStorage.newKey(folder);
        try (InputStream in = file.getInputStream()) {
            storage.put(key, in, file.getSize(), MediaType.APPLICATION_PDF_VALUE);
        } catch (IOException e) {
            throw new com.internyay.exception.StorageException("Could not save the file", e);
        }
        return key;
    }

    public InputStream open(String key) {
        if (key == null || key.isBlank()) {
            throw new NoSuchElementException("No file is attached to this record");
        }
        return storage.open(key);
    }

    public byte[] read(String key) {
        if (key == null || key.isBlank()) {
            throw new NoSuchElementException("No file is attached to this record");
        }
        try (InputStream in = storage.open(key)) {
            return in.readAllBytes();
        } catch (IOException e) {
            throw new com.internyay.exception.StorageException("Could not read the file", e);
        }
    }

    public void delete(String key) {
        if (key == null || key.isBlank()) return;
        storage.delete(key);
    }
}
