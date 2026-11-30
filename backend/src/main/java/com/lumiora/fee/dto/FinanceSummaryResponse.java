package com.lumiora.fee.dto;

import java.math.BigDecimal;

/**
 * Organization (or platform) finance totals. Fee totals cover active fee
 * accounts; payment totals cover the requested date range.
 */
public record FinanceSummaryResponse(
        Long organizationId,
        long totalFeeAccounts,
        BigDecimal totalFees,
        BigDecimal totalDiscount,
        BigDecimal totalPayable,
        BigDecimal totalPaid,
        BigDecimal totalBalance,
        long pendingFeeAccounts,
        long partiallyPaidFeeAccounts,
        long paidFeeAccounts,
        long cancelledFeeAccounts,
        long overdueFeeAccounts,
        BigDecimal overdueAmount,
        long successfulPayments,
        BigDecimal successfulPaymentAmount,
        long cancelledPayments,
        BigDecimal cancelledPaymentAmount) {
}
