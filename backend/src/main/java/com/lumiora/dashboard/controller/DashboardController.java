package com.lumiora.dashboard.controller;

import com.lumiora.dashboard.dto.DashboardResponse;
import com.lumiora.dashboard.dto.FinanceDashboardResponse;
import com.lumiora.dashboard.dto.RoleDashboardResponse;
import com.lumiora.dashboard.service.DashboardService;
import com.lumiora.dto.response.ApiResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
@Tag(name = "Dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping
    @Operation(summary = "Organization overview (SUPER_ADMIN: platform-wide or one organization)")
    public ApiResponse<DashboardResponse> overview(@RequestParam(required = false) Long organizationId) {
        return ApiResponse.success("Dashboard fetched successfully", dashboardService.overview(organizationId));
    }

    @GetMapping("/finance")
    @Operation(summary = "Finance totals, 12-month collection trend and payment-method split")
    public ApiResponse<FinanceDashboardResponse> finance(@RequestParam(required = false) Long organizationId) {
        return ApiResponse.success("Finance dashboard fetched successfully", dashboardService.finance(organizationId));
    }

    @GetMapping("/me")
    @Operation(summary = "Dashboard tailored to the logged-in user's role (any role)")
    public ApiResponse<RoleDashboardResponse> me() {
        return ApiResponse.success("Dashboard fetched successfully", dashboardService.me());
    }
}
