package com.noir.job.service;

import com.noir.job.common.exception.UserException;
import com.noir.job.entity.Otp;
import com.noir.job.entity.User;

public interface OtpService {
    Otp generateAndSaveOtp(User user);
    Otp generateAndSaveOtpWithCooldown(User user, long cooldownSeconds) throws UserException;
    boolean hasRecentOtp(User user, long cooldownSeconds);
    void verifyOtp(String email, String code) throws UserException;
}
