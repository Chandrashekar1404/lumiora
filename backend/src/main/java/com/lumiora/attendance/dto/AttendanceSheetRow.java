package com.lumiora.attendance.dto;

import com.lumiora.attendance.entity.AttendanceStatus;

/**
 * One enrolled student of a batch with their attendance on a given day
 * (status/attendanceId null when not yet marked). Used to render the
 * marking screen.
 */
public record AttendanceSheetRow(
        Long studentId,
        String studentName,
        String studentEmail,
        Long attendanceId,
        AttendanceStatus status,
        String remarks) {
}
