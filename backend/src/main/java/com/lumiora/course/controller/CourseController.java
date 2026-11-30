package com.lumiora.course.controller;

import com.lumiora.common.web.PageRequests;
import com.lumiora.course.dto.CourseCreateRequest;
import com.lumiora.course.dto.CourseResponse;
import com.lumiora.course.dto.CourseUpdateRequest;
import com.lumiora.course.service.CourseService;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;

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
@RequestMapping("/api/courses")
@RequiredArgsConstructor
@Tag(name = "Courses")
public class CourseController {

    private static final Set<String> SORTABLE = Set.of("name", "code", "fee", "createdAt");

    private final CourseService courseService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CourseResponse> create(@Valid @RequestBody CourseCreateRequest request) {
        return ApiResponse.success("Course created successfully", courseService.create(request));
    }

    @GetMapping
    public ApiResponse<PageResponse<CourseResponse>> search(
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Courses fetched successfully", courseService.search(
                organizationId, active, PageRequests.search(search),
                PageRequests.of(page, size, sort, SORTABLE, Sort.by("name"))));
    }

    @GetMapping("/{id}")
    public ApiResponse<CourseResponse> get(@PathVariable Long id) {
        return ApiResponse.success("Course fetched successfully", courseService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<CourseResponse> update(@PathVariable Long id, @Valid @RequestBody CourseUpdateRequest request) {
        return ApiResponse.success("Course updated successfully", courseService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> deactivate(@PathVariable Long id) {
        courseService.setActive(id, false);
        return ApiResponse.success("Course deactivated successfully");
    }

    @PutMapping("/{id}/activate")
    public ApiResponse<Void> activate(@PathVariable Long id) {
        courseService.setActive(id, true);
        return ApiResponse.success("Course activated successfully");
    }
}
