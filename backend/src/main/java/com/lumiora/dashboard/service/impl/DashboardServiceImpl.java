package com.lumiora.dashboard.service.impl;

import com.lumiora.dashboard.service.DashboardService;

import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.common.analytics.AnalyticsQueries;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dashboard.dto.DashboardResponse;
import com.lumiora.dashboard.dto.FinanceDashboardResponse;
import com.lumiora.dashboard.dto.RoleDashboardResponse;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.repository.PaymentRepository;
import com.lumiora.fee.service.FeeService;
import com.lumiora.fee.service.impl.FeeServiceImpl;
import com.lumiora.lead.service.LeadService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardServiceImpl implements DashboardService {

    private final AnalyticsQueries analytics;
    private final CurrentUserService currentUserService;
    private final FeeService feeService;
    private final LeadService leadService;
    private final PaymentRepository paymentRepository;

    @Override
    public DashboardResponse overview(Long organizationId) {
        Long scope = currentUserService.readScope(organizationId);
        LocalDate today = LocalDate.now();
        Map<AttendanceStatus, Long> attendance = analytics.attendanceByStatus(scope, today.minusDays(30), today);

        return new DashboardResponse(
                scope == null ? "PLATFORM" : "ORGANIZATION",
                scope,
                scope == null ? analytics.organizations() : 1,
                analytics.usersWithRole(scope, RoleConstants.STUDENT),
                analytics.usersWithRole(scope, RoleConstants.TRAINER),
                analytics.usersWithRole(scope, RoleConstants.COUNSELOR),
                analytics.usersWithRole(scope, RoleConstants.ACCOUNTANT),
                analytics.courses(scope, false),
                analytics.courses(scope, true),
                analytics.runningBatches(scope),
                analytics.batchesByStatus(scope),
                analytics.enrollmentsByStatus(scope, null, null),
                attendance,
                summarize(attendance).attendancePercentage(),
                analytics.leadsByStatus(scope, null, null),
                analytics.batchUtilisation(scope, 5).stream()
                        .map(row -> new DashboardResponse.BatchUtilisation(
                                (Long) row[0], (String) row[1], (Long) row[2], (Integer) row[3]))
                        .toList());
    }

    @Override
    public FinanceDashboardResponse finance(Long organizationId) {
        Long scope = currentUserService.readScope(organizationId);
        LocalDate twelveMonthsAgo = LocalDate.now().withDayOfMonth(1).minusMonths(11);

        List<FinanceDashboardResponse.MonthlyCollection> monthly = paymentRepository
                .monthlyCollections(scope, twelveMonthsAgo).stream()
                .map(row -> new FinanceDashboardResponse.MonthlyCollection(
                        ((Number) row[0]).intValue(), ((Number) row[1]).intValue(), FeeServiceImpl.toDecimal(row[2])))
                .toList();

        List<FinanceDashboardResponse.MethodCollection> byMethod = paymentRepository
                .totalsByMethod(scope, null, null).stream()
                .map(row -> new FinanceDashboardResponse.MethodCollection(
                        (PaymentMethod) row[0], (Long) row[1], FeeServiceImpl.toDecimal(row[2])))
                .toList();

        return new FinanceDashboardResponse(feeService.summary(scope, null, null), monthly, byMethod);
    }

    @Override
    public RoleDashboardResponse me() {
        String role = currentUserService.getRole();
        Long userId = currentUserService.getCurrentUserId();
        long unread = analytics.unreadNotifications(userId);

        return switch (role) {
            case RoleConstants.SUPER_ADMIN, RoleConstants.ADMIN ->
                    new RoleDashboardResponse(role, unread, overview(null), null, null, null, null);
            case RoleConstants.ACCOUNTANT ->
                    new RoleDashboardResponse(role, unread, null, feeService.summary(null, null, null), null, null, null);
            case RoleConstants.COUNSELOR ->
                    new RoleDashboardResponse(role, unread, null, null, leadService.stats(null, null), null, null);
            case RoleConstants.TRAINER ->
                    new RoleDashboardResponse(role, unread, null, null, null, trainerDashboard(userId), null);
            case RoleConstants.STUDENT ->
                    new RoleDashboardResponse(role, unread, null, null, null, null, studentDashboard(userId));
            default -> new RoleDashboardResponse(role, unread, null, null, null, null, null);
        };
    }

    private RoleDashboardResponse.TrainerDashboard trainerDashboard(Long trainerId) {
        LocalDate today = LocalDate.now();
        return new RoleDashboardResponse.TrainerDashboard(
                analytics.trainerActiveBatches(trainerId),
                analytics.trainerStudents(trainerId),
                analytics.trainerUpcomingExams(trainerId),
                analytics.trainerSubmissionsToGrade(trainerId),
                analytics.trainerClassesOn(trainerId, today.getDayOfWeek()).stream()
                        .map(entry -> new RoleDashboardResponse.ClassSlot(
                                entry.getBatch().getId(), entry.getBatch().getName(),
                                entry.getStartTime(), entry.getEndTime(), entry.getRoom(), entry.getTopic()))
                        .toList(),
                analytics.trainerBatchesMissingAttendance(trainerId, today).stream()
                        .map(row -> new RoleDashboardResponse.BatchRef((Long) row[0], (String) row[1]))
                        .toList());
    }

    private RoleDashboardResponse.StudentDashboard studentDashboard(Long studentId) {
        return new RoleDashboardResponse.StudentDashboard(
                analytics.studentActiveEnrollments(studentId),
                summarize(analytics.studentAttendance(studentId)),
                analytics.studentOutstandingBalance(studentId),
                analytics.studentNextFeeDueDate(studentId),
                analytics.studentUpcomingExams(studentId),
                analytics.studentPendingAssignments(studentId),
                analytics.studentCertificates(studentId));
    }

    private static AttendanceSummaryResponse summarize(Map<AttendanceStatus, Long> counts) {
        return AttendanceSummaryResponse.of(
                counts.getOrDefault(AttendanceStatus.PRESENT, 0L),
                counts.getOrDefault(AttendanceStatus.ABSENT, 0L),
                counts.getOrDefault(AttendanceStatus.LATE, 0L),
                counts.getOrDefault(AttendanceStatus.HALF_DAY, 0L));
    }
}
