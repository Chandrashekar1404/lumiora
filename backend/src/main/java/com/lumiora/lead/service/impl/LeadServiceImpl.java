package com.lumiora.lead.service.impl;

import com.lumiora.lead.dto.LeadFilter;
import com.lumiora.lead.dto.LeadAssignRequest;
import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.course.service.CourseService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.entity.auth.User;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ForbiddenException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.lead.dto.LeadCreateRequest;
import com.lumiora.lead.dto.LeadResponse;
import com.lumiora.lead.dto.LeadStatsResponse;
import com.lumiora.lead.dto.LeadUpdateRequest;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.lead.repository.LeadRepository;
import com.lumiora.lead.service.LeadService;
import com.lumiora.notification.entity.NotificationType;
import com.lumiora.notification.service.NotificationPublisher;
import com.lumiora.organization.entity.Organization;
import com.lumiora.service.UserService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Transactional
public class LeadServiceImpl implements LeadService {

    private static final String ENTITY = "Lead";

    private final LeadRepository leadRepository;
    private final CourseService courseService;
    private final UserService userService;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final NotificationPublisher notificationPublisher;

    @Override
    public LeadResponse create(LeadCreateRequest request) {
        Organization organization = currentUserService.resolveOrganizationForWrite(request.getOrganizationId());
        Long organizationId = organization.getId();

        String email = blankToNull(request.getEmail());
        if (email != null && leadRepository.existsByEmailAndOrganization_Id(email, organizationId)) {
            throw new ConflictException("A lead with this email already exists in this organization");
        }
        if (leadRepository.existsByPhoneAndOrganization_Id(request.getPhone(), organizationId)) {
            throw new ConflictException("A lead with this phone number already exists in this organization");
        }

        Lead lead = new Lead();
        lead.setFirstName(request.getFirstName().trim());
        lead.setLastName(blankToNull(request.getLastName()));
        lead.setEmail(email);
        lead.setPhone(request.getPhone());
        lead.setNotes(request.getNotes());
        lead.setFollowUpDate(request.getFollowUpDate());
        lead.setSource(request.getSource());
        lead.setActive(true);
        lead.setOrganization(organization);
        if (request.getCourseId() != null) {
            lead.setInterestedCourse(courseService.requireInOrganization(request.getCourseId(), organizationId));
        }
        lead.assignTo(resolveCounselor(request.getCounselorId(), organizationId));

        Lead saved = leadRepository.save(lead);
        auditService.log(AuditAction.CREATE, ENTITY, saved.getId(), organizationId,
                "Lead created from " + saved.getSource());
        notifyCounselorAssigned(saved, null);
        return LeadResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<LeadResponse> search(LeadFilter filter, Pageable pageable) {
        Long scope = currentUserService.readScope(filter.organizationId());
        Long counselorFilter = isCounselor() ? currentUserService.getCurrentUserId() : filter.counselorId();
        return PageResponse.of(
                leadRepository.search(scope, counselorFilter, filter.unassigned(), filter.status(), filter.source(),
                        filter.courseId(), filter.followUpBy(), filter.search(), pageable),
                LeadResponse::from);
    }

    @Override
    @Transactional(readOnly = true)
    public LeadResponse get(Long id) {
        return LeadResponse.from(requireManageable(id));
    }

    @Override
    public LeadResponse update(Long id, LeadUpdateRequest request) {
        Lead lead = requireManageable(id);
        Long organizationId = lead.getOrganization().getId();
        User previousCounselor = lead.getCounselor();
        boolean converted = lead.getStatus() == LeadStatus.CONVERTED;

        if (converted && touchesMoreThanNotes(request)) {
            throw new ConflictException("Converted leads can only have their notes updated");
        }

        if (request.getFirstName() != null) {
            if (request.getFirstName().isBlank()) {
                throw new BadRequestException("First name cannot be blank");
            }
            lead.setFirstName(request.getFirstName().trim());
        }
        if (request.getLastName() != null) {
            lead.setLastName(blankToNull(request.getLastName()));
        }
        if (request.getEmail() != null) {
            String email = blankToNull(request.getEmail());
            if (email != null && !email.equalsIgnoreCase(Objects.toString(lead.getEmail(), ""))
                    && leadRepository.existsByEmailAndOrganization_IdAndIdNot(email, organizationId, id)) {
                throw new ConflictException("A lead with this email already exists in this organization");
            }
            lead.setEmail(email);
        }
        if (request.getPhone() != null && !request.getPhone().equals(lead.getPhone())) {
            if (leadRepository.existsByPhoneAndOrganization_IdAndIdNot(request.getPhone(), organizationId, id)) {
                throw new ConflictException("A lead with this phone number already exists in this organization");
            }
            lead.setPhone(request.getPhone());
        }
        if (request.getNotes() != null) {
            lead.setNotes(request.getNotes());
        }
        if (request.getFollowUpDate() != null) {
            lead.setFollowUpDate(request.getFollowUpDate());
        }
        if (request.getSource() != null) {
            lead.setSource(request.getSource());
        }
        if (request.getStatus() != null && request.getStatus() != lead.getStatus()) {
            if (request.getStatus() == LeadStatus.CONVERTED) {
                throw new BadRequestException("Use POST /api/leads/{id}/convert to convert a lead");
            }
            lead.changeStatus(request.getStatus());
            if (request.getStatus() == LeadStatus.LOST) {
                lead.setLostReason(request.getLostReason());
            }
        } else if (request.getLostReason() != null && lead.getStatus() == LeadStatus.LOST) {
            lead.setLostReason(request.getLostReason());
        }
        if (request.getCourseId() != null) {
            lead.setInterestedCourse(courseService.requireInOrganization(request.getCourseId(), organizationId));
        }
        if (request.getCounselorId() != null) {
            if (isCounselor() && !request.getCounselorId().equals(currentUserService.getCurrentUserId())) {
                throw new ForbiddenException("Counselors cannot reassign leads to other counselors");
            }
            lead.assignTo(userService.requireActiveMember(
                    request.getCounselorId(), organizationId, RoleConstants.COUNSELOR));
        }

        auditService.log(AuditAction.UPDATE, ENTITY, id, organizationId, "Lead updated (status " + lead.getStatus() + ")");
        notifyCounselorAssigned(lead, previousCounselor);
        return LeadResponse.from(lead);
    }

    @Override
    public int assign(LeadAssignRequest request) {
        List<Lead> leads = leadRepository.findActiveForUpdate(request.leadIds());
        if (leads.size() < request.leadIds().size()) {
            throw new ResourceNotFoundException("Some of these leads no longer exist. No leads were assigned.");
        }
        Long organizationId = leads.getFirst().getOrganization().getId();
        for (Lead lead : leads) {
            requireAssignable(lead, organizationId);
        }
        User counselor = request.counselorId() == null
                ? null
                : userService.requireActiveMember(request.counselorId(), organizationId, RoleConstants.COUNSELOR);

        List<Lead> changed = leads.stream().filter(lead -> !lead.isAssignedTo(counselor)).toList();
        for (Lead lead : changed) {
            lead.assignTo(counselor);
            auditService.log(AuditAction.UPDATE, ENTITY, lead.getId(), organizationId,
                    counselor == null ? "Lead taken from its counselor" : "Lead assigned to " + counselor.getFullName());
        }
        notifyAssigned(counselor, changed);
        return changed.size();
    }

    @Override
    public void deactivate(Long id) {
        Lead lead = requireManageable(id);
        lead.setActive(false);
        auditService.log(AuditAction.DELETE, ENTITY, id, lead.getOrganization().getId(), "Lead deactivated");
    }

    @Override
    @Transactional(readOnly = true)
    public LeadStatsResponse stats(Long organizationId, Long counselorId) {
        Long scope = currentUserService.readScope(organizationId);
        Long counselorFilter = isCounselor() ? currentUserService.getCurrentUserId() : counselorId;

        Map<LeadStatus, Long> byStatus = new EnumMap<>(LeadStatus.class);
        for (LeadStatus status : LeadStatus.values()) {
            byStatus.put(status, 0L);
        }
        long total = 0;
        for (Object[] row : leadRepository.countByStatus(scope, counselorFilter)) {
            byStatus.put((LeadStatus) row[0], (Long) row[1]);
            total += (Long) row[1];
        }

        Map<LeadSource, Long> bySource = new EnumMap<>(LeadSource.class);
        for (Object[] row : leadRepository.countBySource(scope, counselorFilter)) {
            bySource.put((LeadSource) row[0], (Long) row[1]);
        }

        long convertedCount = byStatus.get(LeadStatus.CONVERTED);
        long closed = convertedCount + byStatus.get(LeadStatus.LOST);
        BigDecimal rate = closed == 0
                ? BigDecimal.ZERO
                : BigDecimal.valueOf(convertedCount * 100).divide(BigDecimal.valueOf(closed), 2, RoundingMode.HALF_UP);

        return new LeadStatsResponse(
                total,
                byStatus,
                bySource,
                leadRepository.countFollowUpsDue(scope, counselorFilter, LocalDate.now()),
                rate);
    }

    @Override
    @Transactional(readOnly = true)
    public Lead requireManageable(Long id) {
        Lead lead = leadRepository.findById(id)
                .filter(Lead::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Lead not found with id: " + id));
        currentUserService.assertInScope(lead.getOrganization(), "Lead not found with id: " + id);
        if (isCounselor() && (lead.getCounselor() == null
                || !lead.getCounselor().getId().equals(currentUserService.getCurrentUserId()))) {
            throw new ResourceNotFoundException("Lead not found with id: " + id);
        }
        return lead;
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private User resolveCounselor(Long counselorId, Long organizationId) {
        if (isCounselor()) {
            Long self = currentUserService.getCurrentUserId();
            if (counselorId != null && !counselorId.equals(self)) {
                throw new ForbiddenException("Counselors cannot assign leads to other counselors");
            }
            return userService.requireActiveMember(self, organizationId, RoleConstants.COUNSELOR);
        }
        return counselorId == null
                ? null
                : userService.requireActiveMember(counselorId, organizationId, RoleConstants.COUNSELOR);
    }

    private void requireAssignable(Lead lead, Long organizationId) {
        currentUserService.assertInScope(lead.getOrganization(),
                "Some of these leads no longer exist. No leads were assigned.");
        if (!organizationId.equals(lead.getOrganization().getId())) {
            throw new BadRequestException("Choose leads of one organization");
        }
        if (lead.getStatus() == LeadStatus.CONVERTED) {
            throw new ConflictException(lead.getFullName() + " is already converted. No leads were assigned.");
        }
        if (lead.getStatus() == LeadStatus.LOST) {
            throw new ConflictException(lead.getFullName() + " is marked lost. No leads were assigned.");
        }
    }

    private void notifyCounselorAssigned(Lead lead, User previousCounselor) {
        if (!lead.isAssignedTo(previousCounselor)) {
            notifyAssigned(lead.getCounselor(), List.of(lead));
        }
    }

    /** One message, however many leads. Nobody is told about what they did themselves. */
    private void notifyAssigned(User counselor, List<Lead> leads) {
        if (counselor == null || leads.isEmpty() || counselor.getId().equals(currentUserService.getCurrentUserId())) {
            return;
        }
        Lead first = leads.getFirst();
        String title = leads.size() == 1
                ? "New lead assigned: " + first.getFirstName()
                : leads.size() + " new leads assigned";
        String message = leads.size() == 1
                ? "Lead " + first.getFullName() + " (" + first.getPhone() + ") has been assigned to you."
                : leads.size() + " leads have been assigned to you. You will find them under Leads.";
        notificationPublisher.notify(counselor, NotificationType.LEAD, title, message, false);
    }

    private boolean isCounselor() {
        return currentUserService.hasRole(RoleConstants.COUNSELOR);
    }

    private boolean touchesMoreThanNotes(LeadUpdateRequest request) {
        return request.getFirstName() != null || request.getLastName() != null || request.getEmail() != null
                || request.getPhone() != null || request.getFollowUpDate() != null || request.getSource() != null
                || request.getStatus() != null || request.getCourseId() != null || request.getCounselorId() != null;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
