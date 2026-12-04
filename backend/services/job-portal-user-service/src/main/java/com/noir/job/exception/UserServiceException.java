package com.noir.job.exception;

import com.noir.job.common.exception.UserException;
import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Base user-defined exception for user-service domain errors with an associated HTTP status.
 */
@Getter
public abstract class UserServiceException extends UserException {

    private final HttpStatus status;

    protected UserServiceException(String message, HttpStatus status) {
        super(message);
        this.status = status;
    }
}
