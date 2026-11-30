package com.lumiora.lead.dto;

import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;

import java.math.BigDecimal;
import java.util.Map;

/**
 * Pipeline figures. Conversion rate = converted / (converted + lost) of
 * closed leads, as a percentage.
 */
public record LeadStatsResponse(
        long totalLeads,
        Map<LeadStatus, Long> byStatus,
        Map<LeadSource, Long> bySource,
        long followUpsDue,
        BigDecimal conversionRate) {
}
