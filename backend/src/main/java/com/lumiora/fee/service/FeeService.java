package com.lumiora.fee.service;

import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.fee.dto.FeeCreateRequest;
import com.lumiora.fee.dto.FeeResponse;
import com.lumiora.fee.dto.FeeUpdateRequest;
import com.lumiora.fee.dto.FinanceSummaryResponse;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.FeeStatus;

import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface FeeService {

    FeeResponse create(FeeCreateRequest request);

    /**
     * Creates a fee account for an enrollment (used by enrollment and lead
     * conversion). An enrollment has one account at most, so a cancelled one
     * is reopened with the new terms.
     */
    FeeAccount createForEnrollment(Enrollment enrollment, BigDecimal totalAmount, BigDecimal discount, LocalDate dueDate);

    PageResponse<FeeResponse> search(
            Long organizationId, FeeStatus status, Long studentId, Long batchId, boolean overdueOnly,
            String search, Pageable pageable);

    FeeResponse get(Long id);

    List<FeeResponse> listForStudent(Long studentId);

    FeeResponse update(Long id, FeeUpdateRequest request);

    void cancel(Long id);

    FinanceSummaryResponse summary(Long organizationId, LocalDate from, LocalDate to);

    /** Loads a fee account the caller may read (students: only their own). */
    FeeAccount requireReadable(Long id);
}
