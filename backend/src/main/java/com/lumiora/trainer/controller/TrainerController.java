package com.lumiora.trainer.controller;

import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.batch.dto.BatchResponse;
import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.trainer.dto.TrainerResponse;
import com.lumiora.trainer.dto.TrainerUpdateRequest;
import com.lumiora.trainer.service.TrainerService;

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
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/trainers")
@RequiredArgsConstructor
@Tag(name = "Trainers", description = "Admins manage trainers; a trainer can only access their own record")
public class TrainerController {

    private static final Set<String> SORTABLE = Set.of("firstName", "lastName", "email", "createdAt");

    private final TrainerService trainerService;

    @GetMapping
    public ApiResponse<PageResponse<TrainerResponse>> search(
            @RequestParam(required = false) UserStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Trainers fetched successfully", trainerService.search(
                organizationId, status, PageRequests.search(search),
                PageRequests.of(page, size, sort, SORTABLE, Sort.by("firstName", "lastName"))));
    }

    @GetMapping("/me")
    public ApiResponse<TrainerResponse> me() {
        return ApiResponse.success("Trainer fetched successfully", trainerService.me());
    }

    @GetMapping("/{id}")
    public ApiResponse<TrainerResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Trainer fetched successfully", trainerService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<TrainerResponse> update(@PathVariable Long id, @Valid @RequestBody TrainerUpdateRequest request) {
        return ApiResponse.success("Trainer updated successfully", trainerService.update(id, request));
    }

    @GetMapping("/{id}/batches")
    public ApiResponse<List<BatchResponse>> batches(@PathVariable Long id) {
        return ApiResponse.success("Trainer batches fetched successfully", trainerService.batches(id));
    }

    @GetMapping("/{id}/attendance")
    public ApiResponse<PageResponse<AttendanceResponse>> attendance(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {

        return ApiResponse.success("Trainer attendance fetched successfully", trainerService.attendance(
                id, from, to, PageRequests.of(page, size, Sort.by(Sort.Direction.DESC, "attendanceDate"))));
    }
}
