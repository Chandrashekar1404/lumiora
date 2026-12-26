package com.lumiora.batch.service.impl;

import com.lumiora.batch.dto.BatchFilter;
import com.lumiora.timetable.repository.TimetableRepository;
import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.batch.dto.BatchCreateRequest;
import com.lumiora.batch.dto.BatchResponse;
import com.lumiora.batch.dto.BatchUpdateRequest;
import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.batch.repository.BatchRepository;
import com.lumiora.batch.service.BatchService;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.course.entity.Course;
import com.lumiora.course.service.CourseService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.enrollment.repository.EnrollmentRepository;
import com.lumiora.entity.auth.User;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.notification.entity.NotificationType;
import com.lumiora.notification.service.NotificationPublisher;
import com.lumiora.organization.entity.Organization;
import com.lumiora.service.UserService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.TextStyle;
import java.util.Locale;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class BatchServiceImpl implements BatchService {

    private static final String ENTITY = "Batch";

    private final BatchRepository batchRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final CourseService courseService;
    private final UserService userService;
    private final TimetableRepository timetableRepository;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final NotificationPublisher notificationPublisher;

    @Override
    public BatchResponse create(BatchCreateRequest request) {
        Organization organization = currentUserService.resolveOrganizationForWrite(request.getOrganizationId());
        String code = request.getCode().trim().toUpperCase();

        if (batchRepository.existsByCodeAndOrganization_Id(code, organization.getId())) {
            throw new ConflictException("A batch with this code already exists in this organization");
        }
        validateSchedule(request.getStartDate(), request.getEndDate(),
                request.getStartTime().isBefore(request.getEndTime()));

        Course course = courseService.requireInOrganization(request.getCourseId(), organization.getId());
        if (!course.isActive()) {
            throw new BadRequestException("Cannot create a batch for an inactive course");
        }

        User trainer = request.getTrainerId() == null
                ? null
                : userService.requireActiveMember(request.getTrainerId(), organization.getId(), RoleConstants.TRAINER);

        Batch batch = new Batch();
        batch.setName(request.getName().trim());
        batch.setCode(code);
        batch.setDescription(request.getDescription());
        batch.setStartDate(request.getStartDate());
        batch.setEndDate(request.getEndDate());
        batch.setSchedule(request.getSchedule());
        batch.setStartTime(request.getStartTime());
        batch.setEndTime(request.getEndTime());
        batch.setCapacity(request.getCapacity());
        batch.setStatus(BatchStatus.UPCOMING);
        batch.setActive(true);
        batch.setOrganization(organization);
        batch.setCourse(course);
        batch.setTrainer(trainer);

        Batch saved = batchRepository.save(batch);
        auditService.log(AuditAction.CREATE, ENTITY, saved.getId(), organization.getId(), "Created batch " + code);
        if (trainer != null) {
            notifyTrainerAssigned(trainer, saved);
        }
        return BatchResponse.from(saved, 0L);
    }

    /**
     * TRAINERs only ever see their own batches; other roles see their
     * organization (SUPER_ADMIN: everything, optionally filtered).
     */
    @Override
    @Transactional(readOnly = true)
    public PageResponse<BatchResponse> search(BatchFilter filter, Pageable pageable) {

        Long scope = currentUserService.readScope(filter.organizationId());
        Long trainerFilter = currentUserService.hasRole(RoleConstants.TRAINER)
                ? currentUserService.getCurrentUserId()
                : filter.trainerId();

        Page<Batch> page = batchRepository.search(scope, filter.courseId(), trainerFilter, filter.unassigned(),
                filter.status(), filter.active(), filter.search(), pageable);
        Map<Long, Long> counts = enrolledCounts(page.getContent());
        return PageResponse.of(page, batch -> BatchResponse.from(batch, counts.getOrDefault(batch.getId(), 0L)));
    }

    @Override
    @Transactional(readOnly = true)
    public BatchResponse get(Long id) {
        Batch batch = requireAccessibleBatch(id);
        return BatchResponse.from(batch, enrolledCount(batch.getId()));
    }

    @Override
    public BatchResponse update(Long id, BatchUpdateRequest request) {
        Batch batch = findScoped(id);
        Long organizationId = batch.getOrganization().getId();
        User previousTrainer = batch.getTrainer();

        if (request.getName() != null) {
            if (request.getName().isBlank()) {
                throw new BadRequestException("Batch name cannot be blank");
            }
            batch.setName(request.getName().trim());
        }
        if (request.getDescription() != null) {
            batch.setDescription(request.getDescription());
        }
        if (request.getStartDate() != null) {
            batch.setStartDate(request.getStartDate());
        }
        if (request.getEndDate() != null) {
            batch.setEndDate(request.getEndDate());
        }
        if (request.getSchedule() != null) {
            batch.setSchedule(request.getSchedule());
        }
        if (request.getStartTime() != null) {
            batch.setStartTime(request.getStartTime());
        }
        if (request.getEndTime() != null) {
            batch.setEndTime(request.getEndTime());
        }
        validateSchedule(batch.getStartDate(), batch.getEndDate(), batch.getStartTime().isBefore(batch.getEndTime()));

        if (request.getCapacity() != null) {
            long enrolled = enrolledCount(id);
            if (request.getCapacity() < enrolled) {
                throw new ConflictException("Capacity cannot be lower than the " + enrolled + " students already enrolled");
            }
            batch.setCapacity(request.getCapacity());
        }
        if (request.getCourseId() != null) {
            batch.setCourse(courseService.requireInOrganization(request.getCourseId(), organizationId));
        }
        if (Boolean.TRUE.equals(request.getClearTrainer())) {
            batch.setTrainer(null);
        } else if (request.getTrainerId() != null) {
            setTrainer(batch, request.getTrainerId());
        }
        if (request.getStatus() != null) {
            batch.setStatus(request.getStatus());
        }
        if (request.getActive() != null) {
            batch.setActive(request.getActive());
        }

        auditService.log(AuditAction.UPDATE, ENTITY, id, organizationId, "Updated batch");

        notifyIfNewTrainer(batch, previousTrainer);
        return BatchResponse.from(batch, enrolledCount(id));
    }

    @Override
    public BatchResponse assignTrainer(Long id, Long trainerId) {
        Batch batch = findScoped(id);
        if (!batch.isActive() || batch.getStatus() == BatchStatus.COMPLETED || batch.getStatus() == BatchStatus.CANCELLED) {
            throw new ConflictException("Only upcoming and ongoing batches can be given to a trainer");
        }
        User previousTrainer = batch.getTrainer();
        if (trainerId == null) {
            batch.setTrainer(null);
        } else {
            setTrainer(batch, trainerId);
        }
        auditService.log(AuditAction.UPDATE, ENTITY, id, batch.getOrganization().getId(),
                trainerId == null ? "Trainer taken off" : "Trainer assigned: " + batch.getTrainer().getFullName());
        notifyIfNewTrainer(batch, previousTrainer);
        return BatchResponse.from(batch, enrolledCount(id));
    }

    @Override
    public void setActive(Long id, boolean active) {
        Batch batch = findScoped(id);
        batch.setActive(active);
        auditService.log(AuditAction.STATUS_CHANGE, ENTITY, id, batch.getOrganization().getId(),
                active ? "Batch activated" : "Batch deactivated");
    }

    @Override
    @Transactional(readOnly = true)
    public Batch requireAccessibleBatch(Long batchId) {
        Batch batch = findScoped(batchId);
        if (currentUserService.hasRole(RoleConstants.TRAINER)
                && (batch.getTrainer() == null
                || !batch.getTrainer().getId().equals(currentUserService.getCurrentUserId()))) {
            throw new ResourceNotFoundException("Batch not found with id: " + batchId);
        }
        return batch;
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private Batch findScoped(Long id) {
        Batch batch = batchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Batch not found with id: " + id));
        currentUserService.assertInScope(batch.getOrganization(), "Batch not found with id: " + id);
        return batch;
    }

    private void validateSchedule(java.time.LocalDate start, java.time.LocalDate end, boolean timeOrderValid) {
        if (end.isBefore(start)) {
            throw new BadRequestException("End date cannot be before start date");
        }
        if (!timeOrderValid) {
            throw new BadRequestException("End time must be after start time");
        }
    }

    private long enrolledCount(Long batchId) {
        return enrollmentRepository.countByBatch_IdAndStatus(batchId, EnrollmentStatus.ENROLLED);
    }

    private Map<Long, Long> enrolledCounts(List<Batch> batches) {
        if (batches.isEmpty()) {
            return Map.of();
        }
        List<Long> ids = batches.stream().map(Batch::getId).toList();
        return enrollmentRepository.countByBatchIdsAndStatus(ids, EnrollmentStatus.ENROLLED).stream()
                .collect(java.util.stream.Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
    }

    /** The trainer must be an active trainer of the batch's organization and free at its class times. */
    private void setTrainer(Batch batch, Long trainerId) {
        User trainer = userService.requireActiveMember(trainerId, batch.getOrganization().getId(), RoleConstants.TRAINER);
        timetableRepository.findClashes(batch.getId(), trainerId, Limit.of(1)).stream().findFirst().ifPresent(clash -> {
            throw new ConflictException(trainer.getFullName() + " already teaches " + clash.getBatch().getName() + " on "
                    + clash.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH)
                    + " from " + clash.getStartTime() + " to " + clash.getEndTime());
        });
        batch.setTrainer(trainer);
    }

    private void notifyIfNewTrainer(Batch batch, User previousTrainer) {
        User trainer = batch.getTrainer();
        if (trainer != null && (previousTrainer == null || !previousTrainer.getId().equals(trainer.getId()))) {
            notifyTrainerAssigned(trainer, batch);
        }
    }

    private void notifyTrainerAssigned(User trainer, Batch batch) {
        notificationPublisher.notify(trainer, NotificationType.BATCH,
                "Assigned to batch " + batch.getName(),
                "You have been assigned as the trainer for batch " + batch.getName() + " (" + batch.getCode()
                        + "), starting " + batch.getStartDate() + ".",
                true);
    }
}
