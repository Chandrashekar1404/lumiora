package com.lumiora.attendance.service;

import com.lumiora.attendance.dto.AttendanceCreateRequest;
import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.attendance.dto.AttendanceSheetRow;
import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.attendance.dto.AttendanceUpdateRequest;
import com.lumiora.attendance.dto.BulkAttendanceRequest;
import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.dto.response.PageResponse;

import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface AttendanceService {

    AttendanceResponse mark(AttendanceCreateRequest request);

    List<AttendanceResponse> markBulk(BulkAttendanceRequest request);

    PageResponse<AttendanceResponse> search(
            Long organizationId, Long batchId, Long studentId, AttendanceStatus status,
            LocalDate from, LocalDate to, Pageable pageable);

    AttendanceResponse get(Long id);

    List<AttendanceSheetRow> sheet(Long batchId, LocalDate date);

    AttendanceSummaryResponse summary(Long organizationId, Long batchId, Long studentId, LocalDate from, LocalDate to);

    AttendanceResponse update(Long id, AttendanceUpdateRequest request);

    void delete(Long id);
}
