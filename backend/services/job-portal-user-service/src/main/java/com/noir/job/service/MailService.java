package com.noir.job.service;

import com.noir.job.exception.EmailDeliveryException;

public interface MailService {
    void sendOtp(String to, String otp) throws EmailDeliveryException;
    void sendPasswordResetLink(String to, String resetLink) throws EmailDeliveryException;
}
