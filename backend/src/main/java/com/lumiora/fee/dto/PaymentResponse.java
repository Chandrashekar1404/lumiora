package com.lumiora.fee.dto;

import com.lumiora.entity.auth.User;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.Payment;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.entity.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record PaymentResponse(
        Long id,
        String receiptNumber,
        Long feeAccountId,
        Long enrollmentId,
        Long organizationId,
        Long studentId,
        String studentName,
        String studentEmail,
        Long batchId,
        String batchName,
        String courseName,
        BigDecimal amount,
        LocalDate paymentDate,
        PaymentMethod paymentMethod,
        String referenceNumber,
        Integer installmentNumber,
        String notes,
        PaymentStatus status,
        String recordedBy,
        LocalDateTime cancelledAt,
        String cancellationReason,
        String gatewayOrderId,
        String gatewayPaymentId,
        LocalDateTime createdAt) {

    public static PaymentResponse from(Payment payment) {
        FeeAccount fee = payment.getFeeAccount();
        User student = fee.getEnrollment().getStudent();
        return new PaymentResponse(
                payment.getId(),
                payment.getReceiptNumber(),
                fee.getId(),
                fee.getEnrollment().getId(),
                payment.getOrganization().getId(),
                student.getId(),
                student.getFullName(),
                student.getEmail(),
                fee.getEnrollment().getBatch().getId(),
                fee.getEnrollment().getBatch().getName(),
                fee.getEnrollment().getBatch().getCourse() != null
                        ? fee.getEnrollment().getBatch().getCourse().getName()
                        : null,
                payment.getAmount(),
                payment.getPaymentDate(),
                payment.getPaymentMethod(),
                payment.getReferenceNumber(),
                payment.getInstallmentNumber(),
                payment.getNotes(),
                payment.getStatus(),
                payment.getRecordedBy() != null ? payment.getRecordedBy().getFullName() : null,
                payment.getCancelledAt(),
                payment.getCancellationReason(),
                payment.getGatewayOrderId(),
                payment.getGatewayPaymentId(),
                payment.getCreatedAt());
    }
}
