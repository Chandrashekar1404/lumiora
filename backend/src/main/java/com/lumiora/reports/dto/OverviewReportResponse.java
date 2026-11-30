package com.lumiora.reports.dto;

public record OverviewReportResponse(
        ReportPeriod period,
        long totalStudents,
        long totalTrainers,
        long totalCounselors,
        long totalAccountants,
        long totalCourses,
        long activeCourses,
        long newEnrollments,
        long attendanceRecords,
        long newLeads,
        long convertedLeads) {
}
