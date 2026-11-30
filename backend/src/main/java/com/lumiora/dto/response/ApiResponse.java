package com.lumiora.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;

import lombok.Getter;

import java.time.Instant;

/**
 * Standard response envelope used by every endpoint.
 *
 * <pre>
 * { "success": true,  "message": "...", "data": {...},   "timestamp": "..." }
 * { "success": false, "message": "...", "errors": {...}, "timestamp": "..." }
 * </pre>
 */
@Getter
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ApiResponse<T> {

    private final boolean success;

    private final String message;

    private final T data;

    private final Object errors;

    private final Instant timestamp = Instant.now();

    public ApiResponse(boolean success, String message, T data) {
        this(success, message, data, null);
    }

    public ApiResponse(boolean success, String message, T data, Object errors) {
        this.success = success;
        this.message = message;
        this.data = data;
        this.errors = errors;
    }

    public static <T> ApiResponse<T> success(String message, T data) {
        return new ApiResponse<>(true, message, data);
    }

    public static <T> ApiResponse<T> success(String message) {
        return new ApiResponse<>(true, message, null);
    }

    public static <T> ApiResponse<T> failure(String message) {
        return new ApiResponse<>(false, message, null);
    }

    public static <T> ApiResponse<T> failure(String message, Object errors) {
        return new ApiResponse<>(false, message, null, errors);
    }
}
