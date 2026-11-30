package com.lumiora.attendance.dto;

import com.lumiora.attendance.entity.Attendance;
import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.batch.entity.Batch;
import com.lumiora.entity.auth.User;

import java.time.LocalDate;

public record AttendanceResponse(
        Long id,
        LocalDate attendanceDate,
        AttendanceStatus status,
        String remarks,
        Long organizationId,
        Long batchId,
        String batchName,
        String batchCode,
        Long studentId,
        String studentName,
        String studentEmail,
        Long markedById,
        String markedByName) {

    public static AttendanceResponse from(Attendance attendance) {
        User student = attendance.getStudent();
        Batch batch = attendance.getBatch();
        User markedBy = attendance.getMarkedBy();
        return new AttendanceResponse(
                attendance.getId(),
                attendance.getAttendanceDate(),
                attendance.getStatus(),
                attendance.getRemarks(),
                attendance.getOrganization() != null ? attendance.getOrganization().getId() : null,
                batch != null ? batch.getId() : null,
                batch != null ? batch.getName() : null,
                batch != null ? batch.getCode() : null,
                student != null ? student.getId() : null,
                student != null ? student.getFullName() : null,
                student != null ? student.getEmail() : null,
                markedBy != null ? markedBy.getId() : null,
                markedBy != null ? markedBy.getFullName() : null);
    }
}
