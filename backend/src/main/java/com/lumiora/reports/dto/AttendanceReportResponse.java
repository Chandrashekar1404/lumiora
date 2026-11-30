package com.lumiora.reports.dto;

import com.lumiora.attendance.dto.AttendanceSummaryResponse;

public record AttendanceReportResponse(ReportPeriod period, AttendanceSummaryResponse summary) {
}
