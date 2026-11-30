package com.lumiora.enrollment.service;

import com.lumiora.batch.entity.Batch;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.dto.EnrollmentCreateRequest;
import com.lumiora.enrollment.dto.EnrollmentResponse;
import com.lumiora.enrollment.dto.EnrollmentUpdateRequest;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.entity.auth.User;

import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;

public interface EnrollmentService {

    EnrollmentResponse create(EnrollmentCreateRequest request);

    PageResponse<EnrollmentResponse> search(
            Long organizationId, Long batchId, Long studentId, EnrollmentStatus status, Pageable pageable);

    EnrollmentResponse get(Long id);

    EnrollmentResponse update(Long id, EnrollmentUpdateRequest request);

    void cancel(Long id);

    /**
     * Core enrollment rules shared with lead conversion: the batch must be
     * open with free capacity (checked under a row lock) and the student must
     * not already be enrolled. A previously cancelled/dropped enrollment is
     * re-activated. Optionally creates the fee account from the course fee.
     */
    Enrollment enroll(
            User student, Batch batch, String notes,
            boolean createFeeAccount, BigDecimal feeDiscount, LocalDate feeDueDate);
}
