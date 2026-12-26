package com.lumiora.performance.dto;

import java.math.BigDecimal;

/**
 * Batches, students and submissions are as of today; the rest is what happened in the period.
 * Classes recorded count for whoever recorded the attendance; the percentages belong to the
 * batch's present trainer and are null when there is nothing to measure.
 */
public record TrainerPerformance(
        Long trainerId,
        String name,
        boolean active,
        long activeBatches,
        long students,
        long submissionsToGrade,
        long classesRecorded,
        BigDecimal attendancePercentage,
        BigDecimal averageResult) {

    public boolean hasWorkInPeriod() {
        return classesRecorded > 0 || attendancePercentage != null || averageResult != null;
    }
}
