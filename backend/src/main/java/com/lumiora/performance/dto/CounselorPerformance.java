package com.lumiora.performance.dto;

import java.math.BigDecimal;

/**
 * Open leads and overdue follow-ups are as of today; the rest is what happened in the period.
 * The conversion rate is the share of converted leads among those converted or lost, null when there were none.
 */
public record CounselorPerformance(
        Long counselorId,
        String name,
        boolean active,
        long openLeads,
        long overdueFollowUps,
        long received,
        long converted,
        long lost,
        BigDecimal conversionRate,
        long activeMinutes) {

    public boolean hasWorkInPeriod() {
        return received + converted + lost + activeMinutes > 0;
    }
}
