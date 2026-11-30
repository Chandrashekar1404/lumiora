package com.lumiora.student.dto;

import com.lumiora.auth.dto.UpdateProfileRequest;

import jakarta.validation.Valid;

/**
 * Partial update of a student. {@code basic} holds name/phone, {@code profile}
 * the student profile. Students editing themselves cannot change their name,
 * admission number or notes.
 */
public record StudentUpdateRequest(
        @Valid UpdateProfileRequest basic,
        @Valid StudentProfileData profile) {
}
