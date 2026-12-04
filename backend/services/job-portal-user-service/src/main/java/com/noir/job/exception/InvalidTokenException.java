package com.noir.job.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when a JWT refresh token or password-reset token is invalid or expired.
 */
public class InvalidTokenException extends UserServiceException {

    public InvalidTokenException(String message) {
        super(message, HttpStatus.UNAUTHORIZED);
    }
}
