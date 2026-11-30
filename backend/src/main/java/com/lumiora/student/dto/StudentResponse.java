package com.lumiora.student.dto;

import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.student.entity.StudentProfile;

import java.time.LocalDateTime;

public record StudentResponse(
        Long id,
        String firstName,
        String lastName,
        String fullName,
        String email,
        String phone,
        UserStatus status,
        Long organizationId,
        LocalDateTime createdAt,
        StudentProfileData profile) {

    public static StudentResponse from(User user, StudentProfile profile) {
        return new StudentResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getStatus(),
                user.getOrganization() != null ? user.getOrganization().getId() : null,
                user.getCreatedAt(),
                StudentProfileData.from(profile));
    }
}
