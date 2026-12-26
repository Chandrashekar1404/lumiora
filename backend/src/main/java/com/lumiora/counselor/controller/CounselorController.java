package com.lumiora.counselor.controller;

import com.lumiora.auth.dto.UpdateProfileRequest;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.people.StaffDirectoryService;
import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.dto.user.UserResponse;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.lead.dto.LeadFilter;
import com.lumiora.lead.dto.LeadResponse;
import com.lumiora.lead.dto.LeadStatsResponse;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.lead.service.LeadService;

import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Set;

@RestController
@RequestMapping("/api/counselors")
@RequiredArgsConstructor
@Tag(name = "Counselors", description = "Admins manage counselors; a counselor can only access their own record")
public class CounselorController {

    private static final String ROLE = RoleConstants.COUNSELOR;
    private static final Set<String> SORTABLE = Set.of("firstName", "lastName", "email", "createdAt");

    private final StaffDirectoryService staffDirectoryService;
    private final LeadService leadService;

    @GetMapping
    public ApiResponse<PageResponse<UserResponse>> search(
            @RequestParam(required = false) UserStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Counselors fetched successfully", staffDirectoryService.search(
                ROLE, organizationId, status, PageRequests.search(search),
                PageRequests.of(page, size, sort, SORTABLE, Sort.by("firstName", "lastName"))));
    }

    @GetMapping("/me")
    public ApiResponse<UserResponse> me() {
        return ApiResponse.success("Counselor fetched successfully", staffDirectoryService.me(ROLE));
    }

    @GetMapping("/{id}")
    public ApiResponse<UserResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Counselor fetched successfully", staffDirectoryService.get(ROLE, id));
    }

    @PutMapping("/{id}")
    public ApiResponse<UserResponse> update(@PathVariable Long id, @Valid @RequestBody UpdateProfileRequest request) {
        return ApiResponse.success("Counselor updated successfully", staffDirectoryService.update(ROLE, id, request));
    }

    @GetMapping("/{id}/leads")
    public ApiResponse<PageResponse<LeadResponse>> leads(
            @PathVariable Long id,
            @RequestParam(required = false) LeadStatus status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {

        User counselor = staffDirectoryService.requireViewable(ROLE, id);
        return ApiResponse.success("Counselor leads fetched successfully", leadService.search(
                LeadFilter.builder().organizationId(counselor.getOrganization().getId()).counselorId(id).status(status).build(),
                PageRequests.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"))));
    }

    @GetMapping("/{id}/stats")
    public ApiResponse<LeadStatsResponse> stats(@PathVariable Long id) {
        User counselor = staffDirectoryService.requireViewable(ROLE, id);
        return ApiResponse.success("Counselor statistics fetched successfully",
                leadService.stats(counselor.getOrganization().getId(), id));
    }
}
