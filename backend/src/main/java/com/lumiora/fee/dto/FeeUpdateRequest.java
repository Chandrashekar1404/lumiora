package com.lumiora.fee.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Partial update of a fee account; balance and status are recalculated. */
public record FeeUpdateRequest(

        @DecimalMin(value = "0.01", message = "Total amount must be greater than zero")
        @Digits(integer = 10, fraction = 2, message = "Amount must have at most 2 decimal places")
        BigDecimal totalAmount,

        @DecimalMin(value = "0.00", message = "Discount cannot be negative")
        @Digits(integer = 10, fraction = 2, message = "Amount must have at most 2 decimal places")
        BigDecimal discountAmount,

        LocalDate dueDate) {
}
