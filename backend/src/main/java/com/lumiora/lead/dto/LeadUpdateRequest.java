package com.lumiora.lead.dto;

import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/** Partial update; null fields are left unchanged. CONVERTED is set only by the convert endpoint. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class LeadUpdateRequest {

    @Size(min = 1, max = 100, message = "First name must be 1-100 characters")
    private String firstName;

    @Size(max = 100, message = "Last name must be at most 100 characters")
    private String lastName;

    @Email(message = "Invalid email address")
    @Size(max = 100, message = "Email must be at most 100 characters")
    private String email;

    @Pattern(regexp = "^\\+?[0-9]{7,14}$", message = "Phone must be 7-14 digits, optionally starting with +")
    private String phone;

    @Size(max = 500, message = "Notes must be at most 500 characters")
    private String notes;

    @FutureOrPresent(message = "Follow-up date cannot be in the past")
    private LocalDate followUpDate;

    private LeadSource source;

    private LeadStatus status;

    /** Required context when marking a lead LOST. */
    @Size(max = 500, message = "Reason must be at most 500 characters")
    private String lostReason;

    private Long courseId;

    private Long counselorId;
}
