package com.lumiora.dto.organization;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Partial update: null fields are left unchanged. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class OrganizationUpdateRequest {

    @Size(min = 1, max = 150, message = "Name must be 1-150 characters")
    private String name;

    @Pattern(regexp = "^[A-Za-z0-9_-]{2,50}$", message = "Code must be 2-50 letters, digits, '-' or '_'")
    private String code;

    @Email(message = "Invalid organization email")
    private String email;

    @Size(max = 20, message = "Phone must be at most 20 characters")
    private String phone;

    @Size(max = 255, message = "Address must be at most 255 characters")
    private String address;
}
