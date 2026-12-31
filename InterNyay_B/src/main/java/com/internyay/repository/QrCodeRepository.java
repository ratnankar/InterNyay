package com.internyay.repository;

import com.internyay.entity.QrCode;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QrCodeRepository extends JpaRepository<QrCode, String> {

    void deleteByUserId(Long userId);
}
