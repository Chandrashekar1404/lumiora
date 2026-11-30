package com.lumiora.enrollment.dto;

import com.lumiora.enrollment.entity.EnrollmentStatus;

import jakarta.validation.constraints.Size;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class EnrollmentUpdateRequest {

    private EnrollmentStatus status;

    @Size(max = 500, message = "Notes must be at most 500 characters")
    private String notes;
}
