package com.noir.job.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * User-defined exception thrown when an uploaded resume cannot be validated or parsed into text.
 */
@Getter
public class ResumeAnalysisException extends RuntimeException {

    private final HttpStatus status;

    public ResumeAnalysisException(String message) {
        this(message, HttpStatus.BAD_REQUEST);
    }

    public ResumeAnalysisException(String message, HttpStatus status) {
        super(message);
        this.status = status;
    }
}
