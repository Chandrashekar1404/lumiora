package com.lumiora.enrollment.controller;

import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.dto.EnrollmentCreateRequest;
import com.lumiora.enrollment.dto.EnrollmentResponse;
import com.lumiora.enrollment.dto.EnrollmentUpdateRequest;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.enrollment.service.EnrollmentService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Sort;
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

import java.util.Set;

@RestController
@RequestMapping("/api/enrollments")
@RequiredArgsConstructor
@Tag(name = "Enrollments")
public class EnrollmentController {

    private static final Set<String> SORTABLE = Set.of("enrollmentDate", "createdAt", "status");

    private final EnrollmentService enrollmentService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Enroll a student; creates the fee account from the course fee unless createFeeAccount=false")
    public ApiResponse<EnrollmentResponse> create(@Valid @RequestBody EnrollmentCreateRequest request) {
        return ApiResponse.success("Student enrolled successfully", enrollmentService.create(request));
    }

    @GetMapping
    public ApiResponse<PageResponse<EnrollmentResponse>> search(
            @RequestParam(required = false) Long batchId,
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) EnrollmentStatus status,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Enrollments fetched successfully", enrollmentService.search(
                organizationId, batchId, studentId, status,
                PageRequests.of(page, size, sort, SORTABLE, Sort.by(Sort.Direction.DESC, "enrollmentDate"))));
    }

    @GetMapping("/{id}")
    public ApiResponse<EnrollmentResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Enrollment fetched successfully", enrollmentService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<EnrollmentResponse> update(
            @PathVariable Long id, @Valid @RequestBody EnrollmentUpdateRequest request) {
        return ApiResponse.success("Enrollment updated successfully", enrollmentService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Cancel an enrollment (unpaid fee account is cancelled too)")
    public ApiResponse<Void> cancel(@PathVariable Long id) {
        enrollmentService.cancel(id);
        return ApiResponse.success("Enrollment cancelled successfully");
    }
}
