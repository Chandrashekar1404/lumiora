package com.lumiora.reports.service;

import com.lumiora.reports.dto.AttendanceReportResponse;
import com.lumiora.reports.dto.EnrollmentReportResponse;
import com.lumiora.reports.dto.FinanceReportResponse;
import com.lumiora.reports.dto.LeadReportResponse;
import com.lumiora.reports.dto.OverviewReportResponse;

import java.time.LocalDate;

public interface ReportService {

    OverviewReportResponse overview(Long organizationId, LocalDate from, LocalDate to);

    FinanceReportResponse finance(Long organizationId, LocalDate from, LocalDate to);

    AttendanceReportResponse attendance(Long organizationId, LocalDate from, LocalDate to);

    EnrollmentReportResponse enrollments(Long organizationId, LocalDate from, LocalDate to);

    LeadReportResponse leads(Long organizationId, LocalDate from, LocalDate to);

    /** CSV export of raw records: payments, enrollments, attendance or leads. */
    byte[] exportCsv(String dataset, Long organizationId, LocalDate from, LocalDate to);
}
