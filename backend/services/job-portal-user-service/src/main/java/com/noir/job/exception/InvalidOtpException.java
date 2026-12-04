package com.noir.job.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when an OTP is missing, expired, already used, or does not match.
 */
public class InvalidOtpException extends UserServiceException {

    public InvalidOtpException(String message) {
        super(message, HttpStatus.BAD_REQUEST);
    }
}
