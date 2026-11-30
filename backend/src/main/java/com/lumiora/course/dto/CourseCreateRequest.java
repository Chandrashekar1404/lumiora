package com.lumiora.course.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CourseCreateRequest {

    @NotBlank(message = "Course name is required")
    @Size(max = 150, message = "Name must be at most 150 characters")
    private String name;

    @NotBlank(message = "Course code is required")
    @Size(max = 50, message = "Code must be at most 50 characters")
    private String code;

    @Size(max = 500, message = "Description must be at most 500 characters")
    private String description;

    @Size(max = 100, message = "Duration must be at most 100 characters")
    private String duration;

    @NotNull(message = "Course fee is required")
    @PositiveOrZero(message = "Course fee cannot be negative")
    @Digits(integer = 10, fraction = 2, message = "Fee must have at most 2 decimal places")
    private BigDecimal fee;

    /** Required for SUPER_ADMIN; defaults to the caller's organization otherwise. */
    private Long organizationId;
}
