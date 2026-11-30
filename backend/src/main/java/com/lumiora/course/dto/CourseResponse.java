package com.lumiora.course.dto;

import com.lumiora.course.entity.Course;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CourseResponse(
        Long id,
        String name,
        String code,
        String description,
        String duration,
        BigDecimal fee,
        boolean active,
        Long organizationId,
        LocalDateTime createdAt) {

    public static CourseResponse from(Course course) {
        return new CourseResponse(
                course.getId(),
                course.getName(),
                course.getCode(),
                course.getDescription(),
                course.getDuration(),
                course.getFee(),
                course.isActive(),
                course.getOrganization() != null ? course.getOrganization().getId() : null,
                course.getCreatedAt());
    }
}
