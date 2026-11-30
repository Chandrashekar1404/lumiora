package com.lumiora.fee.online;

import com.lumiora.dto.response.ApiResponse;
import com.lumiora.fee.dto.PaymentResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api")
@Tag(name = "Online payments", description = "Razorpay checkout for fee payments")
public class OnlinePaymentController {

    private final OnlinePaymentService onlinePaymentService;

    @PostMapping("/online-payments/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a Razorpay order for a fee account (students: own fees)")
    public ApiResponse<OnlinePaymentDtos.CreateOrderResponse> createOrder(
            @Valid @RequestBody OnlinePaymentDtos.CreateOrderRequest request) {
        return ApiResponse.success("Payment order created", onlinePaymentService.createOrder(request));
    }

    @PostMapping("/online-payments/verify")
    @Operation(summary = "Verify the Razorpay checkout result and record the payment")
    public ApiResponse<PaymentResponse> verify(@Valid @RequestBody OnlinePaymentDtos.VerifyRequest request) {
        return ApiResponse.success("Payment verified and recorded", onlinePaymentService.verify(request));
    }

    /** Public endpoint called by Razorpay; authenticated by the HMAC signature header. */
    @PostMapping("/webhooks/razorpay")
    @Operation(summary = "Razorpay webhook receiver (configure payment.captured, payment.failed, order.paid)")
    public ApiResponse<Void> webhook(
            @RequestBody String payload,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        onlinePaymentService.handleWebhook(payload, signature);
        return ApiResponse.success("Webhook processed");
    }
}
