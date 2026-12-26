package com.lumiora.trainer.service.impl;

import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.attendance.repository.AttendanceRepository;
import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.batch.dto.BatchResponse;
import com.lumiora.batch.repository.BatchRepository;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.enrollment.repository.EnrollmentRepository;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.exception.ForbiddenException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.repository.UserRepository;
import com.lumiora.service.UserService;
import com.lumiora.trainer.dto.TrainerResponse;
import com.lumiora.trainer.dto.TrainerUpdateRequest;
import com.lumiora.trainer.entity.TrainerProfile;
import com.lumiora.trainer.repository.TrainerProfileRepository;
import com.lumiora.trainer.service.TrainerService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class TrainerServiceImpl implements TrainerService {

    private final UserRepository userRepository;
    private final TrainerProfileRepository profileRepository;
    private final BatchRepository batchRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final AttendanceRepository attendanceRepository;
    private final UserService userService;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<TrainerResponse> search(Long organizationId, UserStatus status, String search, Pageable pageable) {
        if (isTrainer()) {
            throw new ForbiddenException("Trainers can only view their own record");
        }
        Long scope = currentUserService.readScope(organizationId);
        Page<User> page = userRepository.search(scope, RoleConstants.TRAINER, status, search, pageable);

        List<Long> ids = page.getContent().stream().map(User::getId).toList();
        Map<Long, TrainerProfile> profiles = ids.isEmpty()
                ? Map.of()
                : profileRepository.findAllByUser_IdIn(ids).stream()
                .collect(Collectors.toMap(p -> p.getUser().getId(), Function.identity()));

        return PageResponse.of(page, user -> TrainerResponse.from(
                user, profiles.get(user.getId()), batchRepository.countByTrainer_IdAndActiveTrue(user.getId())));
    }

    @Override
    @Transactional(readOnly = true)
    public TrainerResponse me() {
        if (!isTrainer()) {
            throw new ForbiddenException("Only trainers have a trainer record");
        }
        return toResponse(currentUserService.getCurrentUser());
    }

    @Override
    @Transactional(readOnly = true)
    public TrainerResponse get(Long id) {
        return toResponse(requireViewable(id));
    }

    @Override
    public TrainerResponse update(Long id, TrainerUpdateRequest request) {
        User trainer = requireViewable(id);
        boolean adminEdit = currentUserService.isAdminOrAbove();

        if (request.basic() != null) {
            if (!adminEdit && (request.basic().firstName() != null || request.basic().lastName() != null)) {
                throw new ForbiddenException("Contact your administrator to change your name");
            }
            userService.updateBasicInfo(trainer, request.basic());
        }
        if (request.profile() != null) {
            TrainerProfile profile = profileRepository.findByUser_Id(id).orElseGet(() -> {
                TrainerProfile created = new TrainerProfile();
                created.setUser(trainer);
                return created;
            });
            request.profile().applyTo(profile, adminEdit);
            profileRepository.save(profile);
        }

        auditService.log(AuditAction.UPDATE, "Trainer", id, trainer.getOrganization().getId(),
                adminEdit ? "Trainer details updated" : "Trainer updated own details");
        return toResponse(trainer);
    }

    @Override
    @Transactional(readOnly = true)
    public List<BatchResponse> batches(Long id) {
        User trainer = requireViewable(id);
        return batchRepository.findAllByOrganization_IdAndTrainer_Id(trainer.getOrganization().getId(), id).stream()
                .map(batch -> BatchResponse.from(batch,
                        enrollmentRepository.countByBatch_IdAndStatus(batch.getId(), EnrollmentStatus.ENROLLED)))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AttendanceResponse> attendance(Long id, LocalDate from, LocalDate to, Pageable pageable) {
        User trainer = requireViewable(id);
        return PageResponse.of(
                attendanceRepository.search(trainer.getOrganization().getId(), null, null, id, null, from, to, pageable),
                AttendanceResponse::from);
    }

    private TrainerResponse toResponse(User trainer) {
        return TrainerResponse.from(
                trainer,
                profileRepository.findByUser_Id(trainer.getId()).orElse(null),
                batchRepository.countByTrainer_IdAndActiveTrue(trainer.getId()));
    }

    /** Trainers may only access themselves; admins any trainer in scope. */
    private User requireViewable(Long id) {
        if (isTrainer()) {
            if (!id.equals(currentUserService.getCurrentUserId())) {
                throw new ResourceNotFoundException("Trainer not found with id: " + id);
            }
            return currentUserService.getCurrentUser();
        }
        return userService.requireManagedUser(id, RoleConstants.TRAINER);
    }

    private boolean isTrainer() {
        return currentUserService.hasRole(RoleConstants.TRAINER);
    }
}
