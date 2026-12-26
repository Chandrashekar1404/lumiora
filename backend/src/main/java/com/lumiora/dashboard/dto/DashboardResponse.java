package com.lumiora.dashboard.dto;

import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.lead.entity.LeadStatus;

import java.util.List;
import java.util.Map;

/**
 * Organization overview (SUPER_ADMIN without filter: whole platform).
 * Attendance figures cover the last 30 days. Active batches are the ones running today.
 */
public record DashboardResponse(
        String scopeType,
        Long organizationId,
        long totalOrganizations,
        long totalStudents,
        long totalTrainers,
        long totalCounselors,
        long totalAccountants,
        long totalCourses,
        long activeCourses,
        long activeBatches,
        Map<BatchStatus, Long> batchesByStatus,
        Map<EnrollmentStatus, Long> enrollmentsByStatus,
        Map<AttendanceStatus, Long> attendanceLast30Days,
        java.math.BigDecimal attendancePercentageLast30Days,
        Map<LeadStatus, Long> leadsByStatus,
        List<BatchUtilisation> busiestBatches) {

    public record BatchUtilisation(Long batchId, String batchName, long enrolled, Integer capacity) {
    }
}
