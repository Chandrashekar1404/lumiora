package com.lumiora.reports.dto;

import java.time.LocalDate;

/** Scope and period a report covers (null dates = unbounded). */
public record ReportPeriod(String scopeType, Long organizationId, LocalDate fromDate, LocalDate toDate) {
}
