package com.lumiora.enrollment.service.impl;

import com.lumiora.enrollment.service.EnrollmentService;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.batch.repository.BatchRepository;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.dto.EnrollmentCreateRequest;
import com.lumiora.enrollment.dto.EnrollmentResponse;
import com.lumiora.enrollment.dto.EnrollmentUpdateRequest;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.enrollment.repository.EnrollmentRepository;
import com.lumiora.entity.auth.User;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.repository.FeeAccountRepository;
import com.lumiora.fee.service.FeeService;
import com.lumiora.notification.entity.NotificationType;
import com.lumiora.notification.service.NotificationPublisher;
import com.lumiora.service.UserService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
public class EnrollmentServiceImpl implements EnrollmentService {

    private static final String ENTITY = "Enrollment";

    private final EnrollmentRepository enrollmentRepository;
    private final BatchRepository batchRepository;
    private final FeeAccountRepository feeAccountRepository;
    private final FeeService feeService;
    private final UserService userService;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final NotificationPublisher notificationPublisher;

    @Override
    public EnrollmentResponse create(EnrollmentCreateRequest request) {
        Batch batch = batchRepository.findById(request.getBatchId())
                .orElseThrow(() -> new ResourceNotFoundException("Batch not found with id: " + request.getBatchId()));
        currentUserService.assertInScope(batch.getOrganization(), "Batch not found with id: " + request.getBatchId());

        User student = userService.requireActiveMember(
                request.getStudentId(), batch.getOrganization().getId(), RoleConstants.STUDENT);

        Enrollment enrollment = enroll(
                student, batch, request.getNotes(),
                !Boolean.FALSE.equals(request.getCreateFeeAccount()),
                request.getFeeDiscount(), request.getFeeDueDate());

        return toResponse(enrollment);
    }

    @Override
    public Enrollment enroll(
            User student, Batch batchRef, String notes,
            boolean createFeeAccount, BigDecimal feeDiscount, LocalDate feeDueDate) {

        // Lock the batch row: concurrent enrollments are serialized so the
        // capacity check below cannot be raced.
        Batch batch = batchRepository.findByIdForUpdate(batchRef.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Batch not found with id: " + batchRef.getId()));

        if (!batch.isActive()) {
            throw new BadRequestException("Batch is inactive");
        }
        if (batch.getStatus() == BatchStatus.COMPLETED || batch.getStatus() == BatchStatus.CANCELLED) {
            throw new BadRequestException("Cannot enroll a student in a completed or cancelled batch");
        }
        if (student.getOrganization() == null
                || !student.getOrganization().getId().equals(batch.getOrganization().getId())) {
            throw new BadRequestException("Student and batch must belong to the same organization");
        }

        Optional<Enrollment> existing = enrollmentRepository.findByStudent_IdAndBatch_Id(student.getId(), batch.getId());
        if (existing.isPresent() && existing.get().getStatus() == EnrollmentStatus.ENROLLED) {
            throw new ConflictException("Student is already enrolled in this batch");
        }
        if (existing.isPresent() && existing.get().getStatus() == EnrollmentStatus.COMPLETED) {
            throw new ConflictException("Student has already completed this batch");
        }

        long enrolled = enrollmentRepository.countByBatch_IdAndStatus(batch.getId(), EnrollmentStatus.ENROLLED);
        if (batch.getCapacity() != null && enrolled >= batch.getCapacity()) {
            throw new ConflictException("Batch capacity is full");
        }

        Enrollment enrollment = existing.orElseGet(Enrollment::new);
        boolean reactivated = enrollment.getId() != null;
        enrollment.setEnrollmentDate(LocalDate.now());
        enrollment.setStatus(EnrollmentStatus.ENROLLED);
        if (notes != null) {
            enrollment.setNotes(notes);
        }
        enrollment.setOrganization(batch.getOrganization());
        enrollment.setBatch(batch);
        enrollment.setStudent(student);
        Enrollment saved = enrollmentRepository.save(enrollment);

        // Leaving cancels an unpaid fee account, so a re-enrolled student is charged
        // again. An account with payments was kept and still applies.
        boolean hasOpenFee = feeAccountRepository
                .findByEnrollment_IdAndOrganization_Id(saved.getId(), batch.getOrganization().getId())
                .filter(FeeAccount::isActive)
                .isPresent();
        if (createFeeAccount && !hasOpenFee) {
            BigDecimal courseFee = batch.getCourse() != null ? batch.getCourse().getFee() : null;
            if (courseFee != null && courseFee.signum() > 0) {
                feeService.createForEnrollment(saved, courseFee, feeDiscount,
                        feeDueDate != null ? feeDueDate : batch.getStartDate());
            }
        }

        auditService.log(AuditAction.CREATE, ENTITY, saved.getId(), batch.getOrganization().getId(),
                (reactivated ? "Re-enrolled " : "Enrolled ") + student.getEmail() + " in " + batch.getCode());
        notificationPublisher.notify(student, NotificationType.ENROLLMENT,
                "Enrolled in " + batch.getName(),
                "You have been enrolled in batch " + batch.getName()
                        + (batch.getCourse() != null ? " for " + batch.getCourse().getName() : "")
                        + ". Classes start on " + batch.getStartDate() + ".",
                true);
        return saved;
    }

    /**
     * Admins see their organization; accountants and counselors read too.
     * Results can be narrowed by batch, student and status.
     */
    @Override
    @Transactional(readOnly = true)
    public PageResponse<EnrollmentResponse> search(
            Long organizationId, Long batchId, Long studentId, EnrollmentStatus status, Pageable pageable) {

        Long scope = currentUserService.readScope(organizationId);
        return PageResponse.of(
                enrollmentRepository.search(scope, batchId, studentId, status, pageable),
                this::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public EnrollmentResponse get(Long id) {
        return toResponse(findScoped(id));
    }

    @Override
    public EnrollmentResponse update(Long id, EnrollmentUpdateRequest request) {
        Enrollment enrollment = findScoped(id);

        if (request.getStatus() != null && request.getStatus() != enrollment.getStatus()) {
            if (request.getStatus() == EnrollmentStatus.ENROLLED) {
                Batch batch = batchRepository.findByIdForUpdate(enrollment.getBatch().getId()).orElseThrow();
                long enrolled = enrollmentRepository.countByBatch_IdAndStatus(batch.getId(), EnrollmentStatus.ENROLLED);
                if (batch.getCapacity() != null && enrolled >= batch.getCapacity()) {
                    throw new ConflictException("Batch capacity is full");
                }
            }
            changeStatus(enrollment, request.getStatus());
        }
        if (request.getNotes() != null) {
            enrollment.setNotes(request.getNotes());
        }

        auditService.log(AuditAction.UPDATE, ENTITY, id, enrollment.getOrganization().getId(), "Updated enrollment");
        return toResponse(enrollment);
    }

    @Override
    public void cancel(Long id) {
        Enrollment enrollment = findScoped(id);
        if (enrollment.getStatus() == EnrollmentStatus.CANCELLED) {
            return;
        }
        changeStatus(enrollment, EnrollmentStatus.CANCELLED);
        auditService.log(AuditAction.STATUS_CHANGE, ENTITY, id, enrollment.getOrganization().getId(),
                "Enrollment cancelled");
    }

    /**
     * Cancelling or dropping also cancels an unpaid fee account so the
     * student stops receiving reminders. Accounts with payments are kept for
     * the finance record.
     */
    private void changeStatus(Enrollment enrollment, EnrollmentStatus status) {
        enrollment.setStatus(status);
        if (status == EnrollmentStatus.CANCELLED || status == EnrollmentStatus.DROPPED) {
            feeAccountRepository.findByEnrollment_IdAndOrganization_Id(
                            enrollment.getId(), enrollment.getOrganization().getId())
                    .filter(fee -> fee.getAmountPaid().signum() == 0)
                    .ifPresent(FeeAccount::cancel);
        }
    }

    private Enrollment findScoped(Long id) {
        Enrollment enrollment = enrollmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + id));
        currentUserService.assertInScope(enrollment.getOrganization(), "Enrollment not found with id: " + id);
        return enrollment;
    }

    private EnrollmentResponse toResponse(Enrollment enrollment) {
        Long feeAccountId = feeAccountRepository
                .findByEnrollment_IdAndOrganization_Id(enrollment.getId(), enrollment.getOrganization().getId())
                .map(FeeAccount::getId)
                .orElse(null);
        return EnrollmentResponse.from(enrollment, feeAccountId);
    }
}
