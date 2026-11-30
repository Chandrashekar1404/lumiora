package com.lumiora.lead.controller;

import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.lead.dto.LeadCreateRequest;
import com.lumiora.lead.dto.LeadResponse;
import com.lumiora.lead.dto.LeadStatsResponse;
import com.lumiora.lead.dto.LeadUpdateRequest;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.lead.service.LeadService;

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
@RequestMapping("/api/leads")
@RequiredArgsConstructor
@Tag(name = "Leads", description = "Admissions pipeline; counselors only see their own leads")
public class LeadController {

    private static final Set<String> SORTABLE = Set.of("createdAt", "followUpDate", "firstName", "status");

    private final LeadService leadService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<LeadResponse> create(@Valid @RequestBody LeadCreateRequest request) {
        return ApiResponse.success("Lead created successfully", leadService.create(request));
    }

    @GetMapping
    public ApiResponse<PageResponse<LeadResponse>> search(
            @RequestParam(required = false) LeadStatus status,
            @RequestParam(required = false) LeadSource source,
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) Long counselorId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Leads fetched successfully", leadService.search(
                organizationId, counselorId, status, source, courseId, null, PageRequests.search(search),
                PageRequests.of(page, size, sort, SORTABLE, Sort.by(Sort.Direction.DESC, "createdAt"))));
    }

    @GetMapping("/follow-ups")
    @Operation(summary = "Open leads whose follow-up date is on or before the given date (default today)")
    public ApiResponse<PageResponse<LeadResponse>> followUps(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {

        return ApiResponse.success("Follow-ups fetched successfully", leadService.search(
                null, null, null, null, null, date != null ? date : LocalDate.now(), null,
                PageRequests.of(page, size, Sort.by("followUpDate"))));
    }

    @GetMapping("/stats")
    @Operation(summary = "Pipeline counts by status/source, follow-ups due and conversion rate")
    public ApiResponse<LeadStatsResponse> stats(
            @RequestParam(required = false) Long counselorId,
            @RequestParam(required = false) Long organizationId) {
        return ApiResponse.success("Lead statistics fetched successfully", leadService.stats(organizationId, counselorId));
    }

    @GetMapping("/{id}")
    public ApiResponse<LeadResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Lead fetched successfully", leadService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<LeadResponse> update(@PathVariable Long id, @Valid @RequestBody LeadUpdateRequest request) {
        return ApiResponse.success("Lead updated successfully", leadService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deactivate(@PathVariable Long id) {
        leadService.deactivate(id);
        return ApiResponse.success("Lead deactivated successfully");
    }
}
