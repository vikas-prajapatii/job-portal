package com.noir.job.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Thrown when a local user attempts to log in before verifying their email address via OTP.
 */
@Getter
public class AccountNotVerifiedException extends UserServiceException {

    private final String email;

    public AccountNotVerifiedException(String email, String message) {
        super(message, HttpStatus.FORBIDDEN);
        this.email = email;
    }
}
