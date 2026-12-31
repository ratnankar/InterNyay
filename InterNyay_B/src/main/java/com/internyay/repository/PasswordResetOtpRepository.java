package com.internyay.repository;

import com.internyay.entity.PasswordResetOtp;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PasswordResetOtpRepository extends JpaRepository<PasswordResetOtp, Long> {

    Optional<PasswordResetOtp> findByEmailAndRole(String email, String role);

    void deleteByEmailAndRole(String email, String role);
}
