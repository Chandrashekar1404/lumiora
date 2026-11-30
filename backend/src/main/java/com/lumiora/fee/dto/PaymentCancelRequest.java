package com.lumiora.fee.dto;

import jakarta.validation.constraints.Size;

public record PaymentCancelRequest(
        @Size(max = 500, message = "Reason must be at most 500 characters")
        String reason) {
}
