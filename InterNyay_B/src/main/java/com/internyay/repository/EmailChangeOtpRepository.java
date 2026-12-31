package com.internyay.repository;

import com.internyay.entity.EmailChangeOtp;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EmailChangeOtpRepository extends JpaRepository<EmailChangeOtp, Long> {

    Optional<EmailChangeOtp> findByAccountId(Long accountId);

    void deleteByAccountId(Long accountId);
}
