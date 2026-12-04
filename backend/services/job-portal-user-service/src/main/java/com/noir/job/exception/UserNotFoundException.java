package com.noir.job.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when a requested user account cannot be found.
 */
public class UserNotFoundException extends UserServiceException {

    public UserNotFoundException() {
        super("User doesn't exist", HttpStatus.NOT_FOUND);
    }

    public UserNotFoundException(String message) {
        super(message, HttpStatus.NOT_FOUND);
    }
}
