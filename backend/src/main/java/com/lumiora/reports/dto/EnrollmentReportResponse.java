package com.lumiora.reports.dto;

import com.lumiora.enrollment.entity.EnrollmentStatus;

import java.util.Map;

public record EnrollmentReportResponse(ReportPeriod period, long totalEnrollments, Map<EnrollmentStatus, Long> byStatus) {
}
