package com.lumiora.student.service.impl;

import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.attendance.repository.AttendanceRepository;
import com.lumiora.attendance.service.impl.AttendanceServiceImpl;
import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.dto.EnrollmentResponse;
import com.lumiora.enrollment.repository.EnrollmentRepository;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ForbiddenException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.fee.dto.FeeResponse;
import com.lumiora.fee.dto.PaymentResponse;
import com.lumiora.fee.repository.FeeAccountRepository;
import com.lumiora.fee.service.FeeService;
import com.lumiora.fee.service.PaymentService;
import com.lumiora.service.UserService;
import com.lumiora.student.dto.StudentResponse;
import com.lumiora.student.dto.StudentUpdateRequest;
import com.lumiora.student.entity.StudentProfile;
import com.lumiora.student.repository.StudentProfileRepository;
import com.lumiora.student.repository.StudentRepository;
import com.lumiora.student.service.StudentService;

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
public class StudentServiceImpl implements StudentService {

    private final StudentRepository studentRepository;
    private final StudentProfileRepository profileRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final AttendanceRepository attendanceRepository;
    private final FeeAccountRepository feeAccountRepository;
    private final FeeService feeService;
    private final PaymentService paymentService;
    private final UserService userService;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<StudentResponse> search(
            Long organizationId, UserStatus status, Long batchId, String search, Pageable pageable) {

        if (isStudent()) {
            throw new ForbiddenException("Students can only view their own record");
        }
        Long scope = currentUserService.readScope(organizationId);
        Page<User> page = studentRepository.search(scope, status, batchId, search, pageable);

        List<Long> ids = page.getContent().stream().map(User::getId).toList();
        Map<Long, StudentProfile> profiles = ids.isEmpty()
                ? Map.of()
                : profileRepository.findAllByUser_IdIn(ids).stream()
                .collect(Collectors.toMap(p -> p.getUser().getId(), Function.identity()));

        return PageResponse.of(page, user -> StudentResponse.from(user, profiles.get(user.getId())));
    }

    @Override
    @Transactional(readOnly = true)
    public StudentResponse me() {
        if (!isStudent()) {
            throw new ForbiddenException("Only students have a student record");
        }
        User user = currentUserService.getCurrentUser();
        return StudentResponse.from(user, profileRepository.findByUser_Id(user.getId()).orElse(null));
    }

    @Override
    @Transactional(readOnly = true)
    public StudentResponse get(Long id) {
        User student = requireViewable(id);
        return StudentResponse.from(student, profileRepository.findByUser_Id(id).orElse(null));
    }

    @Override
    public StudentResponse update(Long id, StudentUpdateRequest request) {
        User student = requireViewable(id);
        boolean adminEdit = currentUserService.isAdminOrAbove();

        if (request.basic() != null) {
            if (!adminEdit && (request.basic().firstName() != null || request.basic().lastName() != null)) {
                throw new ForbiddenException("Contact your institute to change your name");
            }
            userService.updateBasicInfo(student, request.basic());
        }

        StudentProfile profile = profileRepository.findByUser_Id(id).orElseGet(() -> {
            StudentProfile created = new StudentProfile();
            created.setUser(student);
            return created;
        });
        if (request.profile() != null) {
            String admission = request.profile().admissionNumber();
            if (adminEdit && admission != null && !admission.isBlank()
                    && profileRepository.existsByAdmissionNumberAndUser_Organization_IdAndUser_IdNot(
                    admission.trim(), student.getOrganization().getId(), id)) {
                throw new ConflictException("Admission number is already used by another student");
            }
            request.profile().applyTo(profile, adminEdit);
            profile = profileRepository.save(profile);
        }

        auditService.log(AuditAction.UPDATE, "Student", id, student.getOrganization().getId(),
                adminEdit ? "Student details updated" : "Student updated own details");
        return StudentResponse.from(student, profile.getId() != null ? profile : null);
    }

    @Override
    @Transactional(readOnly = true)
    public List<EnrollmentResponse> enrollments(Long id) {
        requireViewable(id);
        return enrollmentRepository.findAllByStudent_IdOrderByEnrollmentDateDesc(id).stream()
                .map(enrollment -> EnrollmentResponse.from(enrollment,
                        feeAccountRepository.findByEnrollment_IdAndOrganization_Id(
                                        enrollment.getId(), enrollment.getOrganization().getId())
                                .map(fee -> fee.getId())
                                .orElse(null)))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AttendanceResponse> attendance(Long id, LocalDate from, LocalDate to, Pageable pageable) {
        User student = requireViewable(id);
        return PageResponse.of(
                attendanceRepository.search(student.getOrganization().getId(), null, id, null, null, from, to, pageable),
                AttendanceResponse::from);
    }

    @Override
    @Transactional(readOnly = true)
    public AttendanceSummaryResponse attendanceSummary(Long id, Long batchId, LocalDate from, LocalDate to) {
        User student = requireViewable(id);
        return AttendanceServiceImpl.summarize(
                attendanceRepository.countByStatus(student.getOrganization().getId(), batchId, id, from, to));
    }

    @Override
    @Transactional(readOnly = true)
    public List<FeeResponse> fees(Long id) {
        requireViewable(id);
        return feeService.listForStudent(id);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentResponse> payments(Long id) {
        requireViewable(id);
        return paymentService.listForStudent(id);
    }

    /** Students may only access themselves; admins any student in scope. */
    private User requireViewable(Long id) {
        if (isStudent()) {
            if (!id.equals(currentUserService.getCurrentUserId())) {
                throw new ResourceNotFoundException("Student not found with id: " + id);
            }
            return currentUserService.getCurrentUser();
        }
        return userService.requireManagedUser(id, RoleConstants.STUDENT);
    }

    private boolean isStudent() {
        return currentUserService.hasRole(RoleConstants.STUDENT);
    }
}
