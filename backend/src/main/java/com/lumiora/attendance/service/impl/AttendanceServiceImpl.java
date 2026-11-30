package com.lumiora.attendance.service.impl;

import com.lumiora.attendance.dto.AttendanceCreateRequest;
import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.attendance.dto.AttendanceSheetRow;
import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.attendance.dto.AttendanceUpdateRequest;
import com.lumiora.attendance.dto.BulkAttendanceRequest;
import com.lumiora.attendance.entity.Attendance;
import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.attendance.repository.AttendanceRepository;
import com.lumiora.attendance.service.AttendanceService;
import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.service.BatchService;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.enrollment.repository.EnrollmentRepository;
import com.lumiora.entity.auth.User;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.notification.entity.NotificationType;
import com.lumiora.notification.service.NotificationPublisher;
import com.lumiora.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class AttendanceServiceImpl implements AttendanceService {

    private static final String ENTITY = "Attendance";

    private final AttendanceRepository attendanceRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final BatchService batchService;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final NotificationPublisher notificationPublisher;

    @Override
    public AttendanceResponse mark(AttendanceCreateRequest request) {
        Batch batch = batchService.requireAccessibleBatch(request.getBatchId());
        validateDate(batch, request.getAttendanceDate());
        User student = requireEnrolledStudent(batch, request.getStudentId());

        if (attendanceRepository.existsByStudent_IdAndBatch_IdAndAttendanceDate(
                student.getId(), batch.getId(), request.getAttendanceDate())) {
            throw new ConflictException("Attendance already exists for this student on this date");
        }

        Attendance attendance = new Attendance();
        attendance.setAttendanceDate(request.getAttendanceDate());
        attendance.setOrganization(batch.getOrganization());
        attendance.setBatch(batch);
        attendance.setStudent(student);
        apply(attendance, request.getStatus(), request.getRemarks());

        Attendance saved = attendanceRepository.save(attendance);
        auditService.log(AuditAction.CREATE, ENTITY, saved.getId(), batch.getOrganization().getId(),
                "Marked " + request.getStatus() + " for student " + student.getId() + " on " + request.getAttendanceDate());
        notifyIfAbsent(saved);
        return AttendanceResponse.from(saved);
    }

    @Override
    public List<AttendanceResponse> markBulk(BulkAttendanceRequest request) {
        Batch batch = batchService.requireAccessibleBatch(request.batchId());
        validateDate(batch, request.attendanceDate());

        Map<Long, User> enrolled = enrollmentRepository
                .findAllByBatch_IdAndStatus(batch.getId(), EnrollmentStatus.ENROLLED).stream()
                .map(Enrollment::getStudent)
                .collect(Collectors.toMap(User::getId, Function.identity()));

        Map<Long, Attendance> existing = attendanceRepository
                .findAllByBatch_IdAndAttendanceDate(batch.getId(), request.attendanceDate()).stream()
                .collect(Collectors.toMap(a -> a.getStudent().getId(), Function.identity()));

        List<Attendance> results = new ArrayList<>();
        for (BulkAttendanceRequest.Entry entry : request.records()) {
            User student = enrolled.get(entry.studentId());
            if (student == null) {
                throw new BadRequestException("Student " + entry.studentId() + " is not enrolled in this batch");
            }
            Attendance attendance = existing.get(student.getId());
            AttendanceStatus previous = attendance == null ? null : attendance.getStatus();
            if (attendance == null) {
                attendance = new Attendance();
                attendance.setAttendanceDate(request.attendanceDate());
                attendance.setOrganization(batch.getOrganization());
                attendance.setBatch(batch);
                attendance.setStudent(student);
            }
            apply(attendance, entry.status(), entry.remarks());
            Attendance saved = attendanceRepository.save(attendance);
            results.add(saved);
            if (previous != AttendanceStatus.ABSENT) {
                notifyIfAbsent(saved);
            }
        }

        auditService.log(AuditAction.UPDATE, ENTITY, null, batch.getOrganization().getId(),
                "Bulk attendance for batch " + batch.getCode() + " on " + request.attendanceDate()
                        + " (" + results.size() + " records)");
        return results.stream().map(AttendanceResponse::from).toList();
    }

    /**
     * Trainers only see records of their own batches; everyone else is
     * limited to their organization.
     */
    @Override
    @Transactional(readOnly = true)
    public PageResponse<AttendanceResponse> search(
            Long organizationId, Long batchId, Long studentId, AttendanceStatus status,
            LocalDate from, LocalDate to, Pageable pageable) {

        Long scope = currentUserService.readScope(organizationId);
        Long trainerId = currentUserService.hasRole(RoleConstants.TRAINER)
                ? currentUserService.getCurrentUserId()
                : null;
        return PageResponse.of(
                attendanceRepository.search(scope, batchId, studentId, trainerId, status, from, to, pageable),
                AttendanceResponse::from);
    }

    @Override
    @Transactional(readOnly = true)
    public AttendanceResponse get(Long id) {
        return AttendanceResponse.from(findAccessible(id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttendanceSheetRow> sheet(Long batchId, LocalDate date) {
        Batch batch = batchService.requireAccessibleBatch(batchId);
        Map<Long, Attendance> marked = attendanceRepository.findAllByBatch_IdAndAttendanceDate(batch.getId(), date)
                .stream()
                .collect(Collectors.toMap(a -> a.getStudent().getId(), Function.identity()));

        return enrollmentRepository.findAllByBatch_IdAndStatus(batch.getId(), EnrollmentStatus.ENROLLED).stream()
                .map(Enrollment::getStudent)
                .sorted((a, b) -> a.getFullName().compareToIgnoreCase(b.getFullName()))
                .map(student -> {
                    Attendance record = marked.get(student.getId());
                    return new AttendanceSheetRow(
                            student.getId(),
                            student.getFullName(),
                            student.getEmail(),
                            record != null ? record.getId() : null,
                            record != null ? record.getStatus() : null,
                            record != null ? record.getRemarks() : null);
                })
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public AttendanceSummaryResponse summary(
            Long organizationId, Long batchId, Long studentId, LocalDate from, LocalDate to) {

        Long scope = currentUserService.readScope(organizationId);
        if (batchId != null) {
            batchService.requireAccessibleBatch(batchId);
        } else if (currentUserService.hasRole(RoleConstants.TRAINER)) {
            throw new BadRequestException("batchId is required");
        }
        return summarize(attendanceRepository.countByStatus(scope, batchId, studentId, from, to));
    }

    @Override
    public AttendanceResponse update(Long id, AttendanceUpdateRequest request) {
        Attendance attendance = findAccessible(id);
        AttendanceStatus previous = attendance.getStatus();
        apply(attendance, request.getStatus(), request.getRemarks());
        auditService.log(AuditAction.UPDATE, ENTITY, id, attendance.getOrganization().getId(),
                "Changed " + previous + " -> " + request.getStatus());
        if (previous != AttendanceStatus.ABSENT) {
            notifyIfAbsent(attendance);
        }
        return AttendanceResponse.from(attendance);
    }

    @Override
    public void delete(Long id) {
        Attendance attendance = findAccessible(id);
        attendanceRepository.delete(attendance);
        auditService.log(AuditAction.DELETE, ENTITY, id, attendance.getOrganization().getId(),
                "Deleted attendance of student " + attendance.getStudent().getId()
                        + " on " + attendance.getAttendanceDate());
    }

    /** Builds a summary from [status, count] rows. */
    public static AttendanceSummaryResponse summarize(List<Object[]> rows) {
        Map<AttendanceStatus, Long> counts = new EnumMap<>(AttendanceStatus.class);
        for (Object[] row : rows) {
            counts.put((AttendanceStatus) row[0], (Long) row[1]);
        }
        return AttendanceSummaryResponse.of(
                counts.getOrDefault(AttendanceStatus.PRESENT, 0L),
                counts.getOrDefault(AttendanceStatus.ABSENT, 0L),
                counts.getOrDefault(AttendanceStatus.LATE, 0L),
                counts.getOrDefault(AttendanceStatus.HALF_DAY, 0L));
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private Attendance findAccessible(Long id) {
        Attendance attendance = attendanceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance not found with id: " + id));
        currentUserService.assertInScope(attendance.getOrganization(), "Attendance not found with id: " + id);
        // Re-checks trainer ownership of the batch.
        batchService.requireAccessibleBatch(attendance.getBatch().getId());
        return attendance;
    }

    private void validateDate(Batch batch, LocalDate date) {
        if (date.isAfter(LocalDate.now())) {
            throw new BadRequestException("Attendance cannot be marked for a future date");
        }
        if (date.isBefore(batch.getStartDate()) || date.isAfter(batch.getEndDate())) {
            throw new BadRequestException("Attendance date must be within the batch duration ("
                    + batch.getStartDate() + " to " + batch.getEndDate() + ")");
        }
    }

    private User requireEnrolledStudent(Batch batch, Long studentId) {
        if (!enrollmentRepository.existsByStudent_IdAndBatch_IdAndStatus(studentId, batch.getId(), EnrollmentStatus.ENROLLED)) {
            throw new BadRequestException("Student is not enrolled in this batch");
        }
        return userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + studentId));
    }

    private void apply(Attendance attendance, AttendanceStatus status, String remarks) {
        attendance.setStatus(status);
        attendance.setRemarks(remarks);
        attendance.setMarkedBy(userRepository.getReferenceById(currentUserService.getCurrentUserId()));
    }

    private void notifyIfAbsent(Attendance attendance) {
        if (attendance.getStatus() == AttendanceStatus.ABSENT) {
            notificationPublisher.notify(attendance.getStudent(), NotificationType.ATTENDANCE,
                    "Marked absent on " + attendance.getAttendanceDate(),
                    "You were marked absent for batch " + attendance.getBatch().getName()
                            + " on " + attendance.getAttendanceDate()
                            + ". Contact your trainer if this is incorrect.",
                    false);
        }
    }
}
