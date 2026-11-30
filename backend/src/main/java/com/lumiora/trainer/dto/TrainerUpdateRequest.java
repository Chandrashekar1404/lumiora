package com.lumiora.trainer.dto;

import com.lumiora.auth.dto.UpdateProfileRequest;

import jakarta.validation.Valid;

/** Partial update: basic name/phone and/or the trainer profile. */
public record TrainerUpdateRequest(
        @Valid UpdateProfileRequest basic,
        @Valid TrainerProfileData profile) {
}
