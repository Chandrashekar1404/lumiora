package com.lumiora.attendance.dto;

import com.lumiora.attendance.entity.AttendanceStatus;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

/**
 * Marks (or re-marks) attendance for several students of one batch on one
 * day. Existing records for that day are updated.
 */
public record BulkAttendanceRequest(

        @NotNull(message = "Batch ID is required")
        Long batchId,

        @NotNull(message = "Attendance date is required")
        @PastOrPresent(message = "Attendance cannot be marked for a future date")
        LocalDate attendanceDate,

        @NotEmpty(message = "At least one record is required")
        @Size(max = 500, message = "At most 500 records per request")
        List<@Valid Entry> records) {

    public record Entry(
            @NotNull(message = "Student ID is required")
            Long studentId,

            @NotNull(message = "Attendance status is required")
            AttendanceStatus status,

            @Size(max = 500, message = "Remarks must be at most 500 characters")
            String remarks) {
    }
}
