package com.lumiora.dashboard.dto;

import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.fee.dto.FinanceSummaryResponse;
import com.lumiora.lead.dto.LeadStatsResponse;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Dashboard for the logged-in user. Exactly one of the role sections is
 * filled, matching {@code role}.
 */
public record RoleDashboardResponse(
        String role,
        long unreadNotifications,
        DashboardResponse admin,
        FinanceSummaryResponse accountant,
        LeadStatsResponse counselor,
        TrainerDashboard trainer,
        StudentDashboard student) {

    public record TrainerDashboard(
            long activeBatches,
            long students,
            long upcomingExams,
            long submissionsToGrade,
            List<ClassSlot> todaysClasses,
            List<BatchRef> attendancePendingToday) {
    }

    public record ClassSlot(Long batchId, String batchName, LocalTime startTime, LocalTime endTime,
                            String room, String topic) {
    }

    public record BatchRef(Long batchId, String batchName) {
    }

    public record StudentDashboard(
            long activeEnrollments,
            AttendanceSummaryResponse attendance,
            BigDecimal outstandingFees,
            LocalDate nextFeeDueDate,
            long upcomingExams,
            long pendingAssignments,
            long certificates) {
    }
}
