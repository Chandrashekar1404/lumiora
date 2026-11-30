package com.lumiora.auth.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Partial update of the caller's own basic details; null fields are left unchanged. */
public record UpdateProfileRequest(

        @Size(min = 1, max = 100, message = "First name must be 1-100 characters")
        String firstName,

        @Size(max = 100, message = "Last name must be at most 100 characters")
        String lastName,

        @Pattern(regexp = "^\\+?[0-9]{7,15}$", message = "Phone must be 7-15 digits, optionally starting with +")
        String phone) {
}
