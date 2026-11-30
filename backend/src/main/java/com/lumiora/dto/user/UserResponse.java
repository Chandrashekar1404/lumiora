package com.lumiora.dto.user;

import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;

import java.time.LocalDateTime;

public record UserResponse(
        Long id,
        String firstName,
        String lastName,
        String fullName,
        String email,
        String phone,
        String role,
        UserStatus status,
        boolean locked,
        Long organizationId,
        String organizationName,
        LocalDateTime lastLoginAt,
        LocalDateTime createdAt) {

    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole() != null ? user.getRole().getName() : null,
                user.getStatus(),
                user.isTemporarilyLocked(),
                user.getOrganization() != null ? user.getOrganization().getId() : null,
                user.getOrganization() != null ? user.getOrganization().getName() : null,
                user.getLastLoginAt(),
                user.getCreatedAt());
    }
}
