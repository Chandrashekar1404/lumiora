package com.lumiora.course.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/** Partial update: null fields are left unchanged. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CourseUpdateRequest {

    @Size(min = 1, max = 150, message = "Name must be 1-150 characters")
    private String name;

    @Size(min = 1, max = 50, message = "Code must be 1-50 characters")
    private String code;

    @Size(max = 500, message = "Description must be at most 500 characters")
    private String description;

    @Size(max = 100, message = "Duration must be at most 100 characters")
    private String duration;

    @PositiveOrZero(message = "Course fee cannot be negative")
    @Digits(integer = 10, fraction = 2, message = "Fee must have at most 2 decimal places")
    private BigDecimal fee;

    private Boolean active;
}
