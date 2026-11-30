package com.lumiora.course.service;

import com.lumiora.course.dto.CourseCreateRequest;
import com.lumiora.course.dto.CourseResponse;
import com.lumiora.course.dto.CourseUpdateRequest;
import com.lumiora.course.entity.Course;
import com.lumiora.dto.response.PageResponse;

import org.springframework.data.domain.Pageable;

public interface CourseService {

    CourseResponse create(CourseCreateRequest request);

    PageResponse<CourseResponse> search(Long organizationId, Boolean active, String search, Pageable pageable);

    CourseResponse get(Long id);

    CourseResponse update(Long id, CourseUpdateRequest request);

    void setActive(Long id, boolean active);

    /** Loads a course in the given organization or throws 404. */
    Course requireInOrganization(Long courseId, Long organizationId);
}
