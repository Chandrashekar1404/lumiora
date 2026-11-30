package com.lumiora.dto.organization;

import com.lumiora.organization.entity.Organization;

import java.time.LocalDateTime;

public record OrganizationResponse(
        Long id,
        String name,
        String code,
        String email,
        String phone,
        String address,
        boolean active,
        LocalDateTime createdAt) {

    public static OrganizationResponse from(Organization organization) {
        return new OrganizationResponse(
                organization.getId(),
                organization.getName(),
                organization.getCode(),
                organization.getEmail(),
                organization.getPhone(),
                organization.getAddress(),
                organization.isActive(),
                organization.getCreatedAt());
    }
}
