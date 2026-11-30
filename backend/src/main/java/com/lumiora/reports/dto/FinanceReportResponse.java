package com.lumiora.reports.dto;

import com.lumiora.dashboard.dto.FinanceDashboardResponse;
import com.lumiora.fee.dto.FinanceSummaryResponse;

import java.util.List;

/** Fee position (current) and collections within the period. */
public record FinanceReportResponse(
        ReportPeriod period,
        FinanceSummaryResponse summary,
        List<FinanceDashboardResponse.MethodCollection> collectionsByMethod) {
}
