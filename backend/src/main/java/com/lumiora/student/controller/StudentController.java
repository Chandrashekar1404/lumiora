package com.lumiora.student.controller;

import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.dto.EnrollmentResponse;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.fee.dto.FeeResponse;
import com.lumiora.fee.dto.PaymentResponse;
import com.lumiora.student.dto.StudentResponse;
import com.lumiora.student.dto.StudentUpdateRequest;
import com.lumiora.student.service.StudentService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/students")
@RequiredArgsConstructor
@Tag(name = "Students", description = "Admins manage students; a student can only access their own record")
public class StudentController {

    private static final Set<String> SORTABLE = Set.of("firstName", "lastName", "email", "createdAt");

    private final StudentService studentService;

    @GetMapping
    public ApiResponse<PageResponse<StudentResponse>> search(
            @RequestParam(required = false) UserStatus status,
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Students fetched successfully", studentService.search(
                organizationId, status, batchId, PageRequests.search(search),
                PageRequests.of(page, size, sort, SORTABLE, Sort.by("firstName", "lastName"))));
    }

    @GetMapping("/me")
    public ApiResponse<StudentResponse> me() {
        return ApiResponse.success("Student fetched successfully", studentService.me());
    }

    @GetMapping("/{id}")
    public ApiResponse<StudentResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Student fetched successfully", studentService.get(id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update basic details and profile (students: own contact/guardian details only)")
    public ApiResponse<StudentResponse> update(@PathVariable Long id, @Valid @RequestBody StudentUpdateRequest request) {
        return ApiResponse.success("Student updated successfully", studentService.update(id, request));
    }

    @GetMapping("/{id}/enrollments")
    public ApiResponse<List<EnrollmentResponse>> enrollments(@PathVariable Long id) {
        return ApiResponse.success("Enrollments fetched successfully", studentService.enrollments(id));
    }

    @GetMapping("/{id}/attendance")
    public ApiResponse<PageResponse<AttendanceResponse>> attendance(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {

        return ApiResponse.success("Attendance fetched successfully", studentService.attendance(
                id, from, to, PageRequests.of(page, size, Sort.by(Sort.Direction.DESC, "attendanceDate"))));
    }

    @GetMapping("/{id}/attendance/summary")
    public ApiResponse<AttendanceSummaryResponse> attendanceSummary(
            @PathVariable Long id,
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.success("Attendance summary fetched successfully",
                studentService.attendanceSummary(id, batchId, from, to));
    }

    @GetMapping("/{id}/fees")
    public ApiResponse<List<FeeResponse>> fees(@PathVariable Long id) {
        return ApiResponse.success("Fees fetched successfully", studentService.fees(id));
    }

    @GetMapping("/{id}/payments")
    public ApiResponse<List<PaymentResponse>> payments(@PathVariable Long id) {
        return ApiResponse.success("Payments fetched successfully", studentService.payments(id));
    }
}
