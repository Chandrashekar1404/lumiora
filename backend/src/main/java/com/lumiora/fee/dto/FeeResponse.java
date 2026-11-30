package com.lumiora.fee.dto;

import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.entity.auth.User;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.FeeStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record FeeResponse(
        Long id,
        Long enrollmentId,
        Long organizationId,
        Long studentId,
        String studentName,
        String studentEmail,
        Long batchId,
        String batchName,
        String batchCode,
        String courseName,
        BigDecimal totalAmount,
        BigDecimal discountAmount,
        BigDecimal payableAmount,
        BigDecimal amountPaid,
        BigDecimal balanceAmount,
        LocalDate dueDate,
        boolean overdue,
        FeeStatus status,
        boolean active,
        LocalDateTime createdAt) {

    public static FeeResponse from(FeeAccount fee) {
        Enrollment enrollment = fee.getEnrollment();
        User student = enrollment.getStudent();
        return new FeeResponse(
                fee.getId(),
                enrollment.getId(),
                fee.getOrganization().getId(),
                student.getId(),
                student.getFullName(),
                student.getEmail(),
                enrollment.getBatch().getId(),
                enrollment.getBatch().getName(),
                enrollment.getBatch().getCode(),
                enrollment.getBatch().getCourse() != null ? enrollment.getBatch().getCourse().getName() : null,
                fee.getTotalAmount(),
                fee.getDiscountAmount(),
                fee.getPayableAmount(),
                fee.getAmountPaid(),
                fee.getBalanceAmount(),
                fee.getDueDate(),
                fee.isOverdue(),
                fee.getStatus(),
                fee.isActive(),
                fee.getCreatedAt());
    }
}
