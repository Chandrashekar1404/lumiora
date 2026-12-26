package com.lumiora.fee.controller;

import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.fee.dto.FeeCreateRequest;
import com.lumiora.fee.dto.FeeResponse;
import com.lumiora.fee.dto.FeeUpdateRequest;
import com.lumiora.fee.dto.FinanceSummaryResponse;
import com.lumiora.fee.entity.FeeStatus;
import com.lumiora.fee.service.FeeService;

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
import java.util.Set;

@RestController
@RequestMapping("/api/fees")
@RequiredArgsConstructor
@Tag(name = "Fees", description = "Fee accounts (SUPER_ADMIN, ADMIN, ACCOUNTANT)")
public class FeeController {

    private static final Set<String> SORTABLE = Set.of("dueDate", "createdAt", "balanceAmount", "status");

    private final FeeService feeService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<FeeResponse> create(@Valid @RequestBody FeeCreateRequest request) {
        return ApiResponse.success("Fee account created successfully", feeService.create(request));
    }

    @GetMapping
    public ApiResponse<PageResponse<FeeResponse>> search(
            @RequestParam(required = false) FeeStatus status,
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) Long batchId,
            @RequestParam(defaultValue = "false") boolean overdue,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Fee accounts fetched successfully", feeService.search(
                organizationId, status, studentId, batchId, overdue, search,
                PageRequests.of(page, size, sort, SORTABLE, Sort.by("dueDate"))));
    }

    @GetMapping("/summary")
    @Operation(summary = "Fee and collection totals; payment totals limited to the optional date range")
    public ApiResponse<FinanceSummaryResponse> summary(
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.success("Finance summary fetched successfully", feeService.summary(organizationId, from, to));
    }

    @GetMapping("/{id}")
    public ApiResponse<FeeResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Fee account fetched successfully", feeService.get(id));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Change total, discount or due date; balance and status are recalculated")
    public ApiResponse<FeeResponse> update(@PathVariable Long id, @Valid @RequestBody FeeUpdateRequest request) {
        return ApiResponse.success("Fee account updated successfully", feeService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Cancel a fee account without payments")
    public ApiResponse<Void> cancel(@PathVariable Long id) {
        feeService.cancel(id);
        return ApiResponse.success("Fee account cancelled successfully");
    }
}
