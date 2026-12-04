package com.noir.job.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when attempting to register a user with an email that already exists.
 */
public class UserAlreadyExistsException extends UserServiceException {

    public UserAlreadyExistsException() {
        super("User already exists with this email", HttpStatus.CONFLICT);
    }

    public UserAlreadyExistsException(String message) {
        super(message, HttpStatus.CONFLICT);
    }
}
