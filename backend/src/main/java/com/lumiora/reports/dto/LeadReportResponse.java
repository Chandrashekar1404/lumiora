package com.lumiora.reports.dto;

import com.lumiora.lead.entity.LeadStatus;

import java.math.BigDecimal;
import java.util.Map;

/** Leads created in the period by current status; conversion % of closed leads. */
public record LeadReportResponse(
        ReportPeriod period,
        long totalLeads,
        Map<LeadStatus, Long> byStatus,
        BigDecimal conversionPercentage) {
}
