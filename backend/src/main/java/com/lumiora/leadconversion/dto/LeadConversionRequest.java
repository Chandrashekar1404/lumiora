package com.lumiora.leadconversion.dto;

import com.lumiora.common.validation.PasswordPolicy;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * @param createFeeAccount create the student's fee account from the course fee (default true)
 * @param feeDiscount      optional discount on the course fee
 * @param feeDueDate       defaults to the batch start date
 * @param sendWelcomeEmail email the new student their login details (default true)
 */
public record LeadConversionRequest(

        @NotNull(message = "Batch ID is required")
        Long batchId,

        @NotBlank(message = "Student password is required")
        @Pattern(regexp = PasswordPolicy.REGEX, message = PasswordPolicy.MESSAGE)
        String password,

        Boolean createFeeAccount,

        @DecimalMin(value = "0.00", message = "Discount cannot be negative")
        BigDecimal feeDiscount,

        LocalDate feeDueDate,

        Boolean sendWelcomeEmail) {
}
