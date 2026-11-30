package com.lumiora.lead.dto;

import com.lumiora.lead.entity.LeadSource;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LeadCreateRequest {

    @NotBlank(message = "First name is required")
    @Size(max = 100, message = "First name must be at most 100 characters")
    private String firstName;

    @Size(max = 100, message = "Last name must be at most 100 characters")
    private String lastName;

    @Email(message = "Invalid email address")
    @Size(max = 100, message = "Email must be at most 100 characters")
    private String email;

    @NotBlank(message = "Phone is required")
    @Pattern(regexp = "^\\+?[0-9]{7,14}$", message = "Phone must be 7-14 digits, optionally starting with +")
    private String phone;

    @Size(max = 500, message = "Notes must be at most 500 characters")
    private String notes;

    @FutureOrPresent(message = "Follow-up date cannot be in the past")
    private LocalDate followUpDate;

    @NotNull(message = "Lead source is required")
    private LeadSource source;

    private Long courseId;

    /** Counselors are assigned to their own new leads automatically. */
    private Long counselorId;

    /** Required for SUPER_ADMIN; defaults to the caller's organization otherwise. */
    private Long organizationId;
}
