package com.internyay.storage;

import java.io.InputStream;
import java.util.UUID;

public interface FileStorage {

    static String newKey(String folder) {
        return folder + "/" + UUID.randomUUID();
    }

    void put(String key, InputStream data, long sizeBytes, String contentType);

    InputStream open(String key);

    void delete(String key);
}
