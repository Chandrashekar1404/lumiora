package com.lumiora.dashboard.dto;

import com.lumiora.fee.dto.FinanceSummaryResponse;
import com.lumiora.fee.entity.PaymentMethod;

import java.math.BigDecimal;
import java.util.List;

/** Finance totals plus a 12-month collection trend and a payment-method split. */
public record FinanceDashboardResponse(
        FinanceSummaryResponse summary,
        List<MonthlyCollection> monthlyCollections,
        List<MethodCollection> collectionsByMethod) {

    public record MonthlyCollection(int year, int month, BigDecimal amount) {
    }

    public record MethodCollection(PaymentMethod method, long count, BigDecimal amount) {
    }
}
