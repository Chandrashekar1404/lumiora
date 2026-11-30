package com.lumiora.organization.controller;

import com.lumiora.dto.organization.OrganizationCreateRequest;
import com.lumiora.dto.organization.OrganizationResponse;
import com.lumiora.dto.organization.OrganizationUpdateRequest;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.organization.service.OrganizationService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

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

import java.util.List;

@RestController
@RequestMapping("/api/organizations")
@RequiredArgsConstructor
@Tag(name = "Organizations", description = "Institutions using Lumiora (SUPER_ADMIN)")
public class OrganizationController {

    private final OrganizationService organizationService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<OrganizationResponse> create(@Valid @RequestBody OrganizationCreateRequest request) {
        return ApiResponse.success("Organization created successfully", organizationService.create(request));
    }

    @GetMapping
    public ApiResponse<List<OrganizationResponse>> list(@RequestParam(required = false) Boolean active) {
        return ApiResponse.success("Organizations fetched successfully", organizationService.list(active));
    }

    @GetMapping("/current")
    @Operation(summary = "Organization of the logged-in user (any role)")
    public ApiResponse<OrganizationResponse> current() {
        return ApiResponse.success("Organization fetched successfully", organizationService.current());
    }

    @GetMapping("/{id}")
    public ApiResponse<OrganizationResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Organization fetched successfully", organizationService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<OrganizationResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody OrganizationUpdateRequest request) {
        return ApiResponse.success("Organization updated successfully", organizationService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Deactivate an organization and sign out its users")
    public ApiResponse<Void> deactivate(@PathVariable Long id) {
        organizationService.setActive(id, false);
        return ApiResponse.success("Organization deactivated successfully");
    }

    @PutMapping("/{id}/activate")
    public ApiResponse<Void> activate(@PathVariable Long id) {
        organizationService.setActive(id, true);
        return ApiResponse.success("Organization activated successfully");
    }
}
