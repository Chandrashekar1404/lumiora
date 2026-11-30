package com.lumiora.attendance.controller;

import com.lumiora.attendance.dto.AttendanceCreateRequest;
import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.attendance.dto.AttendanceSheetRow;
import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.attendance.dto.AttendanceUpdateRequest;
import com.lumiora.attendance.dto.BulkAttendanceRequest;
import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.attendance.service.AttendanceService;
import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
@Tag(name = "Attendance", description = "Trainers can only work with their own batches")
public class AttendanceController {

    private static final Set<String> SORTABLE = Set.of("attendanceDate", "createdAt", "status");

    private final AttendanceService attendanceService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<AttendanceResponse> mark(@Valid @RequestBody AttendanceCreateRequest request) {
        return ApiResponse.success("Attendance marked successfully", attendanceService.mark(request));
    }

    @PostMapping("/bulk")
    @Operation(summary = "Mark or update attendance for many students of a batch on one day")
    public ApiResponse<List<AttendanceResponse>> markBulk(@Valid @RequestBody BulkAttendanceRequest request) {
        return ApiResponse.success("Attendance saved successfully", attendanceService.markBulk(request));
    }

    @GetMapping
    public ApiResponse<PageResponse<AttendanceResponse>> search(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) AttendanceStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Attendance fetched successfully", attendanceService.search(
                organizationId, batchId, studentId, status, from, to,
                PageRequests.of(page, size, sort, SORTABLE, Sort.by(Sort.Direction.DESC, "attendanceDate"))));
    }

    @GetMapping("/date")
    @Operation(summary = "All records on one date (kept for compatibility; same as ?from=date&to=date)")
    public ApiResponse<PageResponse<AttendanceResponse>> byDate(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {

        return ApiResponse.success("Attendance fetched successfully", attendanceService.search(
                null, null, null, null, date, date,
                PageRequests.of(page, size, Sort.by("batch.name"))));
    }

    @GetMapping("/batch/{batchId}")
    public ApiResponse<PageResponse<AttendanceResponse>> byBatch(
            @PathVariable Long batchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {

        return ApiResponse.success("Batch attendance fetched successfully", attendanceService.search(
                null, batchId, null, null, from, to,
                PageRequests.of(page, size, Sort.by(Sort.Direction.DESC, "attendanceDate"))));
    }

    @GetMapping("/batch/{batchId}/sheet")
    @Operation(summary = "Enrolled students of a batch with their status on a date (for the marking screen)")
    public ApiResponse<List<AttendanceSheetRow>> sheet(
            @PathVariable Long batchId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ApiResponse.success("Attendance sheet fetched successfully", attendanceService.sheet(batchId, date));
    }

    @GetMapping("/summary")
    @Operation(summary = "Counts and attendance percentage for a batch and/or student over a date range")
    public ApiResponse<AttendanceSummaryResponse> summary(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long organizationId) {
        return ApiResponse.success("Attendance summary fetched successfully",
                attendanceService.summary(organizationId, batchId, studentId, from, to));
    }

    @GetMapping("/{id}")
    public ApiResponse<AttendanceResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Attendance fetched successfully", attendanceService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<AttendanceResponse> update(@PathVariable Long id, @Valid @RequestBody AttendanceUpdateRequest request) {
        return ApiResponse.success("Attendance updated successfully", attendanceService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        attendanceService.delete(id);
        return ApiResponse.success("Attendance deleted successfully");
    }
}
