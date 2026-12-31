package com.internyay.storage;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Collection;
import java.util.List;

@Component
@RequiredArgsConstructor
public class StorageCleaner {

    private final FileStorage storage;

    public void deleteAfterCommit(Collection<String> keys) {
        List<String> list = keys.stream().filter(k -> k != null && !k.isBlank()).toList();
        if (list.isEmpty()) return;

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    list.forEach(storage::delete);
                }
            });
        } else {
            list.forEach(storage::delete);
        }
    }

    public void deleteOnRollback(String key) {
        if (key == null || key.isBlank()) return;
        if (!TransactionSynchronizationManager.isSynchronizationActive()) return;

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    storage.delete(key);
                }
            }
        });
    }
}
