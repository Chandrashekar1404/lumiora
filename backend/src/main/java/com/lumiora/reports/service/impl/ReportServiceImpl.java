package com.lumiora.reports.service.impl;

import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.attendance.entity.Attendance;
import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.attendance.repository.AttendanceRepository;
import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.common.analytics.AnalyticsQueries;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dashboard.dto.FinanceDashboardResponse;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.enrollment.repository.EnrollmentRepository;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ForbiddenException;
import com.lumiora.fee.entity.Payment;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.repository.PaymentRepository;
import com.lumiora.fee.service.FeeService;
import com.lumiora.fee.service.impl.FeeServiceImpl;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.lead.repository.LeadRepository;
import com.lumiora.reports.dto.AttendanceReportResponse;
import com.lumiora.reports.dto.EnrollmentReportResponse;
import com.lumiora.reports.dto.FinanceReportResponse;
import com.lumiora.reports.dto.LeadReportResponse;
import com.lumiora.reports.dto.OverviewReportResponse;
import com.lumiora.reports.dto.ReportPeriod;
import com.lumiora.reports.service.ReportService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportServiceImpl implements ReportService {

    /** Upper bound on exported rows to protect the server. */
    private static final int MAX_EXPORT_ROWS = 50_000;

    private final AnalyticsQueries analytics;
    private final CurrentUserService currentUserService;
    private final FeeService feeService;
    private final PaymentRepository paymentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final AttendanceRepository attendanceRepository;
    private final LeadRepository leadRepository;
    private final AuditService auditService;

    @Override
    public OverviewReportResponse overview(Long organizationId, LocalDate from, LocalDate to) {
        ReportPeriod period = period(organizationId, from, to);
        Long scope = period.organizationId();
        Map<LeadStatus, Long> leads = analytics.leadsByStatus(scope, from, to);
        return new OverviewReportResponse(
                period,
                analytics.usersWithRole(scope, RoleConstants.STUDENT),
                analytics.usersWithRole(scope, RoleConstants.TRAINER),
                analytics.usersWithRole(scope, RoleConstants.COUNSELOR),
                analytics.usersWithRole(scope, RoleConstants.ACCOUNTANT),
                analytics.courses(scope, false),
                analytics.courses(scope, true),
                sum(analytics.enrollmentsByStatus(scope, from, to)),
                sum(analytics.attendanceByStatus(scope, from, to)),
                sum(leads),
                leads.getOrDefault(LeadStatus.CONVERTED, 0L));
    }

    @Override
    public FinanceReportResponse finance(Long organizationId, LocalDate from, LocalDate to) {
        ReportPeriod period = period(organizationId, from, to);
        List<FinanceDashboardResponse.MethodCollection> byMethod = paymentRepository
                .totalsByMethod(period.organizationId(), from, to).stream()
                .map(row -> new FinanceDashboardResponse.MethodCollection(
                        (PaymentMethod) row[0], (Long) row[1], FeeServiceImpl.toDecimal(row[2])))
                .toList();
        return new FinanceReportResponse(period, feeService.summary(period.organizationId(), from, to), byMethod);
    }

    @Override
    public AttendanceReportResponse attendance(Long organizationId, LocalDate from, LocalDate to) {
        ReportPeriod period = period(organizationId, from, to);
        Map<AttendanceStatus, Long> counts = analytics.attendanceByStatus(period.organizationId(), from, to);
        return new AttendanceReportResponse(period, AttendanceSummaryResponse.of(
                counts.get(AttendanceStatus.PRESENT),
                counts.get(AttendanceStatus.ABSENT),
                counts.get(AttendanceStatus.LATE),
                counts.get(AttendanceStatus.HALF_DAY)));
    }

    @Override
    public EnrollmentReportResponse enrollments(Long organizationId, LocalDate from, LocalDate to) {
        ReportPeriod period = period(organizationId, from, to);
        Map<EnrollmentStatus, Long> counts = analytics.enrollmentsByStatus(period.organizationId(), from, to);
        return new EnrollmentReportResponse(period, sum(counts), counts);
    }

    @Override
    public LeadReportResponse leads(Long organizationId, LocalDate from, LocalDate to) {
        ReportPeriod period = period(organizationId, from, to);
        Map<LeadStatus, Long> counts = analytics.leadsByStatus(period.organizationId(), from, to);
        long converted = counts.get(LeadStatus.CONVERTED);
        long closed = converted + counts.get(LeadStatus.LOST);
        BigDecimal rate = closed == 0
                ? BigDecimal.ZERO
                : BigDecimal.valueOf(converted * 100).divide(BigDecimal.valueOf(closed), 2, RoundingMode.HALF_UP);
        return new LeadReportResponse(period, sum(counts), counts, rate);
    }

    @Override
    @Transactional
    public byte[] exportCsv(String dataset, Long organizationId, LocalDate from, LocalDate to) {
        ReportPeriod period = period(organizationId, from, to);
        Long scope = period.organizationId();
        Pageable all = PageRequest.of(0, MAX_EXPORT_ROWS);
        StringBuilder csv = new StringBuilder();

        switch (dataset.toLowerCase(Locale.ROOT)) {
            case "payments" -> {
                csv.append("receipt_number,payment_date,student,email,batch,amount,method,reference,status\n");
                for (Payment p : paymentRepository.search(scope, null, null, null, null, from, to, null,
                        PageRequest.of(0, MAX_EXPORT_ROWS, Sort.by("paymentDate"))).getContent()) {
                    row(csv, p.getReceiptNumber(), p.getPaymentDate(),
                            p.getFeeAccount().getEnrollment().getStudent().getFullName(),
                            p.getFeeAccount().getEnrollment().getStudent().getEmail(),
                            p.getFeeAccount().getEnrollment().getBatch().getName(),
                            p.getAmount(), p.getPaymentMethod(), p.getReferenceNumber(), p.getStatus());
                }
            }
            case "enrollments" -> {
                requireNotAccountantOnly(dataset);
                csv.append("enrollment_date,student,email,batch,course,status\n");
                for (Enrollment e : enrollmentRepository.search(scope, null, null, null,
                        PageRequest.of(0, MAX_EXPORT_ROWS, Sort.by("enrollmentDate"))).getContent()) {
                    if ((from != null && e.getEnrollmentDate().isBefore(from))
                            || (to != null && e.getEnrollmentDate().isAfter(to))) {
                        continue;
                    }
                    row(csv, e.getEnrollmentDate(), e.getStudent().getFullName(), e.getStudent().getEmail(),
                            e.getBatch().getName(),
                            e.getBatch().getCourse() != null ? e.getBatch().getCourse().getName() : "",
                            e.getStatus());
                }
            }
            case "attendance" -> {
                requireNotAccountantOnly(dataset);
                csv.append("date,student,email,batch,status,remarks\n");
                for (Attendance a : attendanceRepository.search(scope, null, null, null, null, from, to,
                        PageRequest.of(0, MAX_EXPORT_ROWS, Sort.by("attendanceDate"))).getContent()) {
                    row(csv, a.getAttendanceDate(), a.getStudent().getFullName(), a.getStudent().getEmail(),
                            a.getBatch().getName(), a.getStatus(), a.getRemarks());
                }
            }
            case "leads" -> {
                requireNotAccountantOnly(dataset);
                csv.append("created_at,first_name,last_name,email,phone,source,status,course,counselor\n");
                for (Lead l : leadRepository.search(scope, null, false, null, null, null, null, null, all).getContent()) {
                    if ((from != null && l.getCreatedAt() != null && l.getCreatedAt().toLocalDate().isBefore(from))
                            || (to != null && l.getCreatedAt() != null && l.getCreatedAt().toLocalDate().isAfter(to))) {
                        continue;
                    }
                    row(csv, l.getCreatedAt(), l.getFirstName(), l.getLastName(), l.getEmail(), l.getPhone(),
                            l.getSource(), l.getStatus(),
                            l.getInterestedCourse() != null ? l.getInterestedCourse().getName() : "",
                            l.getCounselor() != null ? l.getCounselor().getFullName() : "");
                }
            }
            default -> throw new BadRequestException(
                    "Unknown dataset '" + dataset + "'. Use payments, enrollments, attendance or leads.");
        }

        auditService.log(AuditAction.EXPORT, "Report", null, scope,
                "Exported " + dataset + " (" + period.fromDate() + " to " + period.toDate() + ")");
        // UTF-8 BOM so spreadsheet apps detect the encoding.
        return ("﻿" + csv).getBytes(StandardCharsets.UTF_8);
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private ReportPeriod period(Long organizationId, LocalDate from, LocalDate to) {
        if (from != null && to != null && to.isBefore(from)) {
            throw new BadRequestException("toDate cannot be before fromDate");
        }
        Long scope = currentUserService.readScope(organizationId);
        return new ReportPeriod(scope == null ? "PLATFORM" : "ORGANIZATION", scope, from, to);
    }

    private void requireNotAccountantOnly(String dataset) {
        if (currentUserService.hasRole(RoleConstants.ACCOUNTANT)) {
            throw new ForbiddenException("Accountants can only export payments");
        }
    }

    private static long sum(Map<?, Long> counts) {
        return counts.values().stream().mapToLong(Long::longValue).sum();
    }

    private static void row(StringBuilder csv, Object... values) {
        for (int i = 0; i < values.length; i++) {
            if (i > 0) {
                csv.append(',');
            }
            csv.append(escape(values[i]));
        }
        csv.append('\n');
    }

    /** RFC 4180 quoting plus a guard against spreadsheet formula injection. */
    private static String escape(Object value) {
        if (value == null) {
            return "";
        }
        String text = value.toString();
        if (!text.isEmpty() && "=+-@".indexOf(text.charAt(0)) >= 0 && !(value instanceof Number)) {
            text = "'" + text;
        }
        if (text.contains(",") || text.contains("\"") || text.contains("\n") || text.contains("\r")) {
            text = "\"" + text.replace("\"", "\"\"") + "\"";
        }
        return text;
    }
}
