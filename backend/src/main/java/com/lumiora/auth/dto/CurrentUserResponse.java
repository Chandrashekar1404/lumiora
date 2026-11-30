package com.lumiora.auth.dto;

import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;

import java.time.LocalDateTime;

public record CurrentUserResponse(
        Long id,
        String email,
        String firstName,
        String lastName,
        String fullName,
        String phone,
        String role,
        UserStatus status,
        Long organizationId,
        String organizationName,
        LocalDateTime lastLoginAt) {

    public static CurrentUserResponse from(User user) {
        return new CurrentUserResponse(
                user.getId(),
                user.getEmail(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                user.getPhone(),
                user.getRole().getName(),
                user.getStatus(),
                user.getOrganization() != null ? user.getOrganization().getId() : null,
                user.getOrganization() != null ? user.getOrganization().getName() : null,
                user.getLastLoginAt());
    }
}
