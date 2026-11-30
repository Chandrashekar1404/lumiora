package com.lumiora.leadconversion.controller;

import com.lumiora.dto.response.ApiResponse;
import com.lumiora.leadconversion.dto.LeadConversionRequest;
import com.lumiora.leadconversion.dto.LeadConversionResponse;
import com.lumiora.leadconversion.service.LeadConversionService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/leads")
@RequiredArgsConstructor
@Tag(name = "Leads")
public class LeadConversionController {

    private final LeadConversionService leadConversionService;

    @PostMapping("/{leadId}/convert")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create the student account, enroll in a batch and create the fee account")
    public ApiResponse<LeadConversionResponse> convert(
            @PathVariable Long leadId, @Valid @RequestBody LeadConversionRequest request) {
        return ApiResponse.success("Lead converted successfully", leadConversionService.convertLead(leadId, request));
    }
}
