package com.lumiora.student.service;

import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.dto.EnrollmentResponse;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.fee.dto.FeeResponse;
import com.lumiora.fee.dto.PaymentResponse;
import com.lumiora.student.dto.StudentResponse;
import com.lumiora.student.dto.StudentUpdateRequest;

import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface StudentService {

    PageResponse<StudentResponse> search(
            Long organizationId, UserStatus status, Long batchId, String search, Pageable pageable);

    StudentResponse me();

    StudentResponse get(Long id);

    StudentResponse update(Long id, StudentUpdateRequest request);

    List<EnrollmentResponse> enrollments(Long id);

    PageResponse<AttendanceResponse> attendance(Long id, LocalDate from, LocalDate to, Pageable pageable);

    AttendanceSummaryResponse attendanceSummary(Long id, Long batchId, LocalDate from, LocalDate to);

    List<FeeResponse> fees(Long id);

    List<PaymentResponse> payments(Long id);
}
