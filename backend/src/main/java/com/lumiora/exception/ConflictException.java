package com.lumiora.exception;

import org.springframework.http.HttpStatus;

public class ConflictException extends ApiException {

    public ConflictException() {
        super(HttpStatus.CONFLICT, "Request conflicts with the current state");
    }

    public ConflictException(String message) {
        super(HttpStatus.CONFLICT, message);
    }
}
