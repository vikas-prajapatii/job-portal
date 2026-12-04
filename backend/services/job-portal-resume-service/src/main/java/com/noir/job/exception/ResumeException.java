package com.noir.job.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * User-defined exception for resume validation and file-storage errors.
 */
@Getter
public class ResumeException extends RuntimeException {

    private final HttpStatus status;

    public ResumeException(String message) {
        this(message, HttpStatus.BAD_REQUEST);
    }

    public ResumeException(String message, HttpStatus status) {
        super(message);
        this.status = status;
    }
}
