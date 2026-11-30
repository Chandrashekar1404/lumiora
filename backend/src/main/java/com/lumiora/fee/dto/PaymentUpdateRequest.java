package com.lumiora.fee.dto;

import com.lumiora.fee.entity.PaymentMethod;

import jakarta.validation.constraints.Size;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Corrects payment metadata. The amount can't change: cancel and re-record instead. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PaymentUpdateRequest {

    private PaymentMethod paymentMethod;

    @Size(max = 100, message = "Reference number must be at most 100 characters")
    private String referenceNumber;

    @Size(max = 500, message = "Notes must be at most 500 characters")
    private String notes;
}
