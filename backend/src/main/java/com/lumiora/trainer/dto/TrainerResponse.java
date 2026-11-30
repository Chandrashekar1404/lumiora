package com.lumiora.trainer.dto;

import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.trainer.entity.TrainerProfile;

import java.time.LocalDateTime;

public record TrainerResponse(
        Long id,
        String firstName,
        String lastName,
        String fullName,
        String email,
        String phone,
        UserStatus status,
        Long organizationId,
        long activeBatches,
        LocalDateTime createdAt,
        TrainerProfileData profile) {

    public static TrainerResponse from(User user, TrainerProfile profile, long activeBatches) {
        return new TrainerResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getStatus(),
                user.getOrganization() != null ? user.getOrganization().getId() : null,
                activeBatches,
                user.getCreatedAt(),
                TrainerProfileData.from(profile));
    }
}
