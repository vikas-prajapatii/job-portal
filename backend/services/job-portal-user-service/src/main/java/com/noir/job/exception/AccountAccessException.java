package com.noir.job.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when an account is suspended, restricted, or lacks permission for an action.
 */
public class AccountAccessException extends UserServiceException {

    public AccountAccessException(String message) {
        super(message, HttpStatus.FORBIDDEN);
    }
}
