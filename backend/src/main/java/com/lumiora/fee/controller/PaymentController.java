package com.lumiora.fee.controller;

import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.fee.dto.PaymentCancelRequest;
import com.lumiora.fee.dto.PaymentCreateRequest;
import com.lumiora.fee.dto.PaymentResponse;
import com.lumiora.fee.dto.PaymentUpdateRequest;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.entity.PaymentStatus;
import com.lumiora.fee.service.PaymentService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(name = "Payments", description = "Offline payment recording and history")
public class PaymentController {

    private static final Set<String> SORTABLE = Set.of("paymentDate", "amount", "createdAt");

    private final PaymentService paymentService;

    @PostMapping("/fees/{feeId}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Record a payment against a fee account")
    public ApiResponse<PaymentResponse> record(
            @PathVariable Long feeId, @Valid @RequestBody PaymentCreateRequest request) {
        return ApiResponse.success("Payment recorded successfully", paymentService.record(feeId, request));
    }

    @GetMapping("/fees/{feeId}/payments")
    public ApiResponse<List<PaymentResponse>> listForFee(@PathVariable Long feeId) {
        return ApiResponse.success("Payments fetched successfully", paymentService.listForFee(feeId));
    }

    @GetMapping("/payments")
    public ApiResponse<PageResponse<PaymentResponse>> search(
            @RequestParam(required = false) Long feeAccountId,
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) PaymentMethod method,
            @RequestParam(required = false) PaymentStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Payments fetched successfully", paymentService.search(
                organizationId, feeAccountId, studentId, method, status, from, to, search,
                PageRequests.of(page, size, sort, SORTABLE, Sort.by(Sort.Direction.DESC, "paymentDate"))));
    }

    @GetMapping("/payments/{id}")
    public ApiResponse<PaymentResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Payment fetched successfully", paymentService.get(id));
    }

    @GetMapping("/payments/{id}/receipt")
    @Operation(summary = "Download the payment receipt as PDF (students: own payments only)")
    public org.springframework.http.ResponseEntity<byte[]> receipt(@PathVariable Long id) {
        byte[] pdf = paymentService.receiptPdf(id);
        return org.springframework.http.ResponseEntity.ok()
                .contentType(org.springframework.http.MediaType.APPLICATION_PDF)
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"receipt-" + id + ".pdf\"")
                .body(pdf);
    }

    @PutMapping("/payments/{id}")
    @Operation(summary = "Correct method, reference or notes of a payment")
    public ApiResponse<PaymentResponse> update(@PathVariable Long id, @Valid @RequestBody PaymentUpdateRequest request) {
        return ApiResponse.success("Payment updated successfully", paymentService.update(id, request));
    }

    @DeleteMapping("/payments/{id}")
    @Operation(summary = "Cancel an offline payment; the amount is returned to the fee balance")
    public ApiResponse<PaymentResponse> cancel(
            @PathVariable Long id, @Valid @RequestBody(required = false) PaymentCancelRequest request) {
        return ApiResponse.success("Payment cancelled successfully",
                paymentService.cancel(id, request != null ? request.reason() : null));
    }
}
