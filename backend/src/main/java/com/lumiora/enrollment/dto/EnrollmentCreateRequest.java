package com.lumiora.enrollment.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class EnrollmentCreateRequest {

    @NotNull(message = "Student ID is required")
    private Long studentId;

    @NotNull(message = "Batch ID is required")
    private Long batchId;

    @Size(max = 500, message = "Notes must be at most 500 characters")
    private String notes;

    /**
     * Create the student's fee account from the course fee (default true).
     */
    private Boolean createFeeAccount;

    @DecimalMin(value = "0.00", message = "Discount cannot be negative")
    private BigDecimal feeDiscount;

    /** Fee due date; defaults to the batch start date. */
    private LocalDate feeDueDate;
}
