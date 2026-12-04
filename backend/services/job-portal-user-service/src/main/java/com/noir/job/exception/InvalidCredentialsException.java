package com.noir.job.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when authentication fails due to incorrect credentials.
 */
public class InvalidCredentialsException extends UserServiceException {

    public InvalidCredentialsException() {
        super("Your credentials are wrong", HttpStatus.UNAUTHORIZED);
    }

    public InvalidCredentialsException(String message) {
        super(message, HttpStatus.UNAUTHORIZED);
    }
}
