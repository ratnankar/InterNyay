package com.internyay.service;

import com.internyay.entity.QrCode;
import com.internyay.repository.QrCodeRepository;
import com.internyay.util.ProfileImages;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class QrCodeService {

    private final QrCodeRepository repo;

    public String store(Long userId, String dataUrl) {
        if (dataUrl == null || dataUrl.isBlank()) return null;
        ProfileImages.check(dataUrl);
        QrCode saved = repo.save(QrCode.builder().userId(userId).image(dataUrl).build());
        return saved.getId();
    }

    public String resolve(String qrCodeId) {
        if (qrCodeId == null || qrCodeId.isBlank()) return null;
        return repo.findById(qrCodeId).map(QrCode::getImage).orElse(null);
    }

    @Transactional
    public void deleteForUser(Long userId) {
        if (userId == null) return;
        repo.deleteByUserId(userId);
    }
}
