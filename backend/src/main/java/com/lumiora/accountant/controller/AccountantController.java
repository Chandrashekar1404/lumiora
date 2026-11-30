package com.lumiora.accountant.controller;

import com.lumiora.auth.dto.UpdateProfileRequest;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.people.StaffDirectoryService;
import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.dto.user.UserResponse;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.fee.dto.FinanceSummaryResponse;
import com.lumiora.fee.service.FeeService;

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
import java.util.Set;

@RestController
@RequestMapping("/api/accountants")
@RequiredArgsConstructor
@Tag(name = "Accountants", description = "Admins manage accountants; an accountant can only access their own record")
public class AccountantController {

    private static final String ROLE = RoleConstants.ACCOUNTANT;
    private static final Set<String> SORTABLE = Set.of("firstName", "lastName", "email", "createdAt");

    private final StaffDirectoryService staffDirectoryService;
    private final FeeService feeService;

    @GetMapping
    public ApiResponse<PageResponse<UserResponse>> search(
            @RequestParam(required = false) UserStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Accountants fetched successfully", staffDirectoryService.search(
                ROLE, organizationId, status, PageRequests.search(search),
                PageRequests.of(page, size, sort, SORTABLE, Sort.by("firstName", "lastName"))));
    }

    @GetMapping("/me")
    public ApiResponse<UserResponse> me() {
        return ApiResponse.success("Accountant fetched successfully", staffDirectoryService.me(ROLE));
    }

    @GetMapping("/{id}")
    public ApiResponse<UserResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Accountant fetched successfully", staffDirectoryService.get(ROLE, id));
    }

    @PutMapping("/{id}")
    public ApiResponse<UserResponse> update(@PathVariable Long id, @Valid @RequestBody UpdateProfileRequest request) {
        return ApiResponse.success("Accountant updated successfully", staffDirectoryService.update(ROLE, id, request));
    }

    @GetMapping("/{id}/finance-summary")
    @Operation(summary = "Finance totals of the accountant's organization")
    public ApiResponse<FinanceSummaryResponse> financeSummary(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {

        User accountant = staffDirectoryService.requireViewable(ROLE, id);
        return ApiResponse.success("Finance summary fetched successfully",
                feeService.summary(accountant.getOrganization().getId(), from, to));
    }
}
