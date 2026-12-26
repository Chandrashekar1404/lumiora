package com.lumiora.fee.service;

import com.lumiora.dto.response.PageResponse;
import com.lumiora.fee.dto.PaymentCreateRequest;
import com.lumiora.fee.dto.PaymentResponse;
import com.lumiora.fee.dto.PaymentUpdateRequest;
import com.lumiora.fee.entity.Payment;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.entity.PaymentStatus;

import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface PaymentService {

    PaymentResponse record(Long feeAccountId, PaymentCreateRequest request);

    /**
     * Records a payment confirmed by the payment gateway. Idempotent on the
     * gateway payment id: a second call returns the existing payment.
     */
    Payment recordGatewayPayment(
            Long feeAccountId, BigDecimal amount, PaymentMethod method,
            String gatewayOrderId, String gatewayPaymentId);

    PageResponse<PaymentResponse> search(
            Long organizationId, Long feeAccountId, Long studentId, PaymentMethod method,
            PaymentStatus status, LocalDate from, LocalDate to, String search, Pageable pageable);

    List<PaymentResponse> listForFee(Long feeAccountId);

    List<PaymentResponse> listForStudent(Long studentId);

    PaymentResponse get(Long id);

    PaymentResponse update(Long id, PaymentUpdateRequest request);

    PaymentResponse cancel(Long id, String reason);

    /** PDF receipt for a payment the caller may read. */
    byte[] receiptPdf(Long id);

    /** Loads a payment the caller may read (students: only their own). */
    Payment requireReadable(Long id);
}
