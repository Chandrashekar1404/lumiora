package com.lumiora.batch.dto;

import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.entity.BatchStatus;

import java.time.LocalDate;
import java.time.LocalTime;

public record BatchResponse(
        Long id,
        String name,
        String code,
        String description,
        LocalDate startDate,
        LocalDate endDate,
        String schedule,
        LocalTime startTime,
        LocalTime endTime,
        Integer capacity,
        Long enrolledCount,
        Long availableSeats,
        BatchStatus status,
        boolean active,
        Long organizationId,
        Long courseId,
        String courseName,
        Long trainerId,
        String trainerName) {

    public static BatchResponse from(Batch batch, Long enrolledCount) {
        Long available = enrolledCount == null || batch.getCapacity() == null
                ? null
                : Math.max(0, batch.getCapacity() - enrolledCount);
        return new BatchResponse(
                batch.getId(),
                batch.getName(),
                batch.getCode(),
                batch.getDescription(),
                batch.getStartDate(),
                batch.getEndDate(),
                batch.getSchedule(),
                batch.getStartTime(),
                batch.getEndTime(),
                batch.getCapacity(),
                enrolledCount,
                available,
                batch.getStatus(),
                batch.isActive(),
                batch.getOrganization() != null ? batch.getOrganization().getId() : null,
                batch.getCourse() != null ? batch.getCourse().getId() : null,
                batch.getCourse() != null ? batch.getCourse().getName() : null,
                batch.getTrainer() != null ? batch.getTrainer().getId() : null,
                batch.getTrainer() != null ? batch.getTrainer().getFullName() : null);
    }

    public static BatchResponse from(Batch batch) {
        return from(batch, null);
    }
}
