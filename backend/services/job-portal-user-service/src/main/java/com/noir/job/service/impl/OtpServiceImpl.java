package com.noir.job.service.impl;

import com.noir.job.common.domain.UserStatus;
import com.noir.job.common.exception.UserException;
import com.noir.job.entity.Otp;
import com.noir.job.entity.User;
import com.noir.job.exception.InvalidOtpException;
import com.noir.job.exception.UserNotFoundException;
import com.noir.job.repository.OtpRepository;
import com.noir.job.repository.UserRepository;
import com.noir.job.service.OtpService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class OtpServiceImpl implements OtpService {

    private final UserRepository userRepository;
    private final OtpRepository otpRepository;

    @Value("${app.otp.expiry:5}")
    private int otpExpiry;

    @Override
    @Transactional
    public Otp generateAndSaveOtp(User user) {
        String code = generateOtp();
        Otp otp = Otp.builder()
                .code(code)
                .user(user)
                .expiresAt(LocalDateTime.now().plusMinutes(otpExpiry))
                .verified(false)
                .build();
        return otpRepository.save(otp);
    }

    @Override
    @Transactional
    public Otp generateAndSaveOtpWithCooldown(User user, long cooldownSeconds) throws UserException {
        Otp latest = otpRepository.findTopByUserOrderByCreatedAtDesc(user).orElse(null);
        if (latest != null && !latest.isVerified() && latest.getCreatedAt() != null) {
            long elapsed = Duration.between(latest.getCreatedAt(), LocalDateTime.now()).getSeconds();
            if (elapsed < cooldownSeconds) {
                long remaining = Math.max(1, cooldownSeconds - elapsed);
                throw new InvalidOtpException("Please wait " + remaining + " seconds before requesting a new OTP");
            }
        }
        return generateAndSaveOtp(user);
    }

    @Override
    public boolean hasRecentOtp(User user, long cooldownSeconds) {
        return otpRepository.findTopByUserOrderByCreatedAtDesc(user)
                .filter(otp -> !otp.isVerified()
                        && otp.getCreatedAt() != null
                        && otp.getExpiresAt().isAfter(LocalDateTime.now())
                        && Duration.between(otp.getCreatedAt(), LocalDateTime.now()).getSeconds() < cooldownSeconds)
                .isPresent();
    }

    @Override
    @Transactional
    public void verifyOtp(String email, String code) throws UserException {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase();
        String normalizedCode = code == null ? "" : code.trim();

        User user = userRepository.findByEmail(normalizedEmail);
        if (user == null || user.getStatus() == UserStatus.DELETED) {
            throw new UserNotFoundException("User doesn't exist");
        }

        Otp otp = otpRepository
                .findTopByUserOrderByCreatedAtDesc(user)
                .orElseThrow(() ->
                        new InvalidOtpException("OTP not found. Please request a new code"));

        if (otp.isVerified()) {
            throw new InvalidOtpException("OTP has already been used. Please request a new code");
        }

        if (otp.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new InvalidOtpException("OTP has expired. Please request a new code");
        }

        if (!otp.getCode().equals(normalizedCode)) {
            throw new InvalidOtpException("Invalid OTP code. Please check and try again");
        }

        otp.setVerified(true);
        user.setVerified(true);
        user.setStatus(UserStatus.ACTIVE);
        user.setLastLogin(LocalDateTime.now());

        otpRepository.save(otp);
        userRepository.save(user);
    }

    private String generateOtp() {
        SecureRandom random = new SecureRandom();
        return String.valueOf(
                100000 + random.nextInt(900000)
        );
    }
}
