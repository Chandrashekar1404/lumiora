package com.lumiora.fee.online;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

/** Request/response payloads for Razorpay checkout. */
public final class OnlinePaymentDtos {

    private OnlinePaymentDtos() {
    }

    /**
     * @param amount optional; defaults to the full outstanding balance
     */
    public record CreateOrderRequest(
            @NotNull(message = "Fee account ID is required")
            Long feeAccountId,

            @DecimalMin(value = "1.00", message = "Amount must be at least 1.00")
            @Digits(integer = 10, fraction = 2, message = "Amount must have at most 2 decimal places")
            BigDecimal amount) {
    }

    /** Everything the frontend needs to open Razorpay Checkout. */
    public record CreateOrderResponse(
            String keyId,
            String orderId,
            long amountInPaise,
            BigDecimal amount,
            String currency,
            Long feeAccountId,
            String organizationName,
            String description,
            String studentName,
            String studentEmail,
            String studentPhone) {
    }

    /** Fields returned by Razorpay Checkout's success handler. */
    public record VerifyRequest(
            @NotBlank(message = "razorpayOrderId is required")
            String razorpayOrderId,

            @NotBlank(message = "razorpayPaymentId is required")
            String razorpayPaymentId,

            @NotBlank(message = "razorpaySignature is required")
            String razorpaySignature) {
    }
}
