package com.lumiora.enrollment.dto;

import com.lumiora.batch.entity.Batch;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.entity.auth.User;

import java.time.LocalDate;

public record EnrollmentResponse(
        Long id,
        LocalDate enrollmentDate,
        EnrollmentStatus status,
        String notes,
        Long organizationId,
        Long batchId,
        String batchName,
        String batchCode,
        Long courseId,
        String courseName,
        Long studentId,
        String studentName,
        String studentEmail,
        Long feeAccountId) {

    public static EnrollmentResponse from(Enrollment enrollment, Long feeAccountId) {
        User student = enrollment.getStudent();
        Batch batch = enrollment.getBatch();
        return new EnrollmentResponse(
                enrollment.getId(),
                enrollment.getEnrollmentDate(),
                enrollment.getStatus(),
                enrollment.getNotes(),
                enrollment.getOrganization() != null ? enrollment.getOrganization().getId() : null,
                batch != null ? batch.getId() : null,
                batch != null ? batch.getName() : null,
                batch != null ? batch.getCode() : null,
                batch != null && batch.getCourse() != null ? batch.getCourse().getId() : null,
                batch != null && batch.getCourse() != null ? batch.getCourse().getName() : null,
                student != null ? student.getId() : null,
                student != null ? student.getFullName() : null,
                student != null ? student.getEmail() : null,
                feeAccountId);
    }

    public static EnrollmentResponse from(Enrollment enrollment) {
        return from(enrollment, null);
    }
}
