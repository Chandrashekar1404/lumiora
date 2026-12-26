package com.lumiora.performance.controller;

import com.lumiora.dto.response.ApiResponse;
import com.lumiora.performance.dto.ActiveDay;
import com.lumiora.performance.dto.CounselorPerformance;
import com.lumiora.performance.dto.PerformancePeriod;
import com.lumiora.performance.dto.TrainerPerformance;
import com.lumiora.performance.service.PerformanceService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/performance")
@RequiredArgsConstructor
@Tag(name = "Performance", description = "How counselors and trainers are doing, for at most 366 days")
public class PerformanceController {

    private final PerformanceService performanceService;

    @GetMapping("/counselors")
    @Operation(summary = "Leads and active time per counselor")
    public ApiResponse<List<CounselorPerformance>> counselors(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long organizationId) {
        return ApiResponse.success("Counselor performance fetched successfully",
                performanceService.counselors(organizationId, new PerformancePeriod(from, to)));
    }

    @GetMapping("/counselors/{id}/activity")
    @Operation(summary = "Active minutes per day; counselors may only ask for their own")
    public ApiResponse<List<ActiveDay>> activity(
            @PathVariable Long id,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ApiResponse.success("Active time fetched successfully",
                performanceService.activeDays(id, new PerformancePeriod(from, to)));
    }

    @GetMapping("/trainers")
    @Operation(summary = "Batches, classes, attendance and results per trainer")
    public ApiResponse<List<TrainerPerformance>> trainers(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long organizationId) {
        return ApiResponse.success("Trainer performance fetched successfully",
                performanceService.trainers(organizationId, new PerformancePeriod(from, to)));
    }
}
