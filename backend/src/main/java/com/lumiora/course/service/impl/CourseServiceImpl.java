package com.lumiora.course.service.impl;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.course.dto.CourseCreateRequest;
import com.lumiora.course.dto.CourseResponse;
import com.lumiora.course.dto.CourseUpdateRequest;
import com.lumiora.course.entity.Course;
import com.lumiora.course.repository.CourseRepository;
import com.lumiora.course.service.CourseService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.organization.entity.Organization;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class CourseServiceImpl implements CourseService {

    private static final String ENTITY = "Course";

    private final CourseRepository courseRepository;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;

    @Override
    public CourseResponse create(CourseCreateRequest request) {
        Organization organization = currentUserService.resolveOrganizationForWrite(request.getOrganizationId());
        String code = request.getCode().trim().toUpperCase();

        if (courseRepository.existsByCodeAndOrganization_Id(code, organization.getId())) {
            throw new ConflictException("A course with this code already exists in this organization");
        }

        Course course = new Course();
        course.setName(request.getName().trim());
        course.setCode(code);
        course.setDescription(request.getDescription());
        course.setDuration(request.getDuration());
        course.setFee(request.getFee());
        course.setActive(true);
        course.setOrganization(organization);

        Course saved = courseRepository.save(course);
        auditService.log(AuditAction.CREATE, ENTITY, saved.getId(), organization.getId(),
                "Created course " + code);
        return CourseResponse.from(saved);
    }

    /**
     * Admins see all courses of their organization (SUPER_ADMIN: all, or one
     * organization via the filter). Other roles only see active courses.
     */
    @Override
    @Transactional(readOnly = true)
    public PageResponse<CourseResponse> search(Long organizationId, Boolean active, String search, Pageable pageable) {
        Long scope = currentUserService.readScope(organizationId);
        Boolean activeFilter = currentUserService.isAdminOrAbove() ? active : Boolean.TRUE;
        return PageResponse.of(courseRepository.search(scope, activeFilter, search, pageable), CourseResponse::from);
    }

    @Override
    @Transactional(readOnly = true)
    public CourseResponse get(Long id) {
        Course course = findScoped(id);
        if (!course.isActive() && !currentUserService.isAdminOrAbove()) {
            throw new ResourceNotFoundException("Course not found with id: " + id);
        }
        return CourseResponse.from(course);
    }

    @Override
    public CourseResponse update(Long id, CourseUpdateRequest request) {
        Course course = findScoped(id);

        if (request.getName() != null) {
            if (request.getName().isBlank()) {
                throw new BadRequestException("Course name cannot be blank");
            }
            course.setName(request.getName().trim());
        }
        if (request.getCode() != null) {
            String code = request.getCode().trim().toUpperCase();
            if (!code.equals(course.getCode())
                    && courseRepository.existsByCodeAndOrganization_IdAndIdNot(
                    code, course.getOrganization().getId(), id)) {
                throw new ConflictException("A course with this code already exists in this organization");
            }
            course.setCode(code);
        }
        if (request.getDescription() != null) {
            course.setDescription(request.getDescription());
        }
        if (request.getDuration() != null) {
            course.setDuration(request.getDuration());
        }
        if (request.getFee() != null) {
            course.setFee(request.getFee());
        }
        if (request.getActive() != null) {
            course.setActive(request.getActive());
        }

        auditService.log(AuditAction.UPDATE, ENTITY, id, course.getOrganization().getId(), "Updated course");
        return CourseResponse.from(course);
    }

    @Override
    public void setActive(Long id, boolean active) {
        Course course = findScoped(id);
        course.setActive(active);
        auditService.log(AuditAction.STATUS_CHANGE, ENTITY, id, course.getOrganization().getId(),
                active ? "Course activated" : "Course deactivated");
    }

    @Override
    @Transactional(readOnly = true)
    public Course requireInOrganization(Long courseId, Long organizationId) {
        return courseRepository.findByIdAndOrganization_Id(courseId, organizationId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Course not found in this organization: " + courseId));
    }

    private Course findScoped(Long id) {
        Course course = courseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found with id: " + id));
        currentUserService.assertInScope(course.getOrganization(), "Course not found with id: " + id);
        return course;
    }
}
