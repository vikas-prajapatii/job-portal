package com.noir.job.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when an email notification (OTP or password reset) cannot be delivered.
 */
public class EmailDeliveryException extends UserServiceException {

    public EmailDeliveryException(String message) {
        super(message, HttpStatus.SERVICE_UNAVAILABLE);
    }
}
