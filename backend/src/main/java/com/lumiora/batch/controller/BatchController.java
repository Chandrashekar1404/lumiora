package com.lumiora.batch.controller;

import com.lumiora.batch.dto.BatchCreateRequest;
import com.lumiora.batch.dto.BatchFilter;
import com.lumiora.batch.dto.BatchResponse;
import com.lumiora.batch.dto.BatchTrainerRequest;
import com.lumiora.batch.dto.BatchUpdateRequest;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.batch.service.BatchService;
import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Sort;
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

import java.util.Set;

@RestController
@RequestMapping("/api/batches")
@RequiredArgsConstructor
@Tag(name = "Batches")
public class BatchController {

    private static final Set<String> SORTABLE = Set.of("name", "code", "startDate", "endDate", "createdAt", "status");

    private final BatchService batchService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BatchResponse> create(@Valid @RequestBody BatchCreateRequest request) {
        return ApiResponse.success("Batch created successfully", batchService.create(request));
    }

    @GetMapping
    @Operation(summary = "Search batches; trainers only see their own")
    public ApiResponse<PageResponse<BatchResponse>> search(
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) Long trainerId,
            @RequestParam(defaultValue = "false") boolean unassigned,
            @RequestParam(required = false) BatchStatus status,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Batches fetched successfully", batchService.search(
                new BatchFilter(organizationId, courseId, trainerId, unassigned, status, active, PageRequests.search(search)),
                PageRequests.of(page, size, sort, SORTABLE, Sort.by(Sort.Direction.DESC, "startDate"))));
    }

    @GetMapping("/{id}")
    public ApiResponse<BatchResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Batch fetched successfully", batchService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<BatchResponse> update(@PathVariable Long id, @Valid @RequestBody BatchUpdateRequest request) {
        return ApiResponse.success("Batch updated successfully", batchService.update(id, request));
    }

    @PutMapping("/{id}/trainer")
    @Operation(summary = "Assign a trainer, or nobody")
    public ApiResponse<BatchResponse> assignTrainer(@PathVariable Long id, @RequestBody BatchTrainerRequest request) {
        return ApiResponse.success("Trainer assigned successfully", batchService.assignTrainer(id, request.trainerId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deactivate(@PathVariable Long id) {
        batchService.setActive(id, false);
        return ApiResponse.success("Batch deactivated successfully");
    }

    @PutMapping("/{id}/activate")
    public ApiResponse<Void> activate(@PathVariable Long id) {
        batchService.setActive(id, true);
        return ApiResponse.success("Batch activated successfully");
    }
}
