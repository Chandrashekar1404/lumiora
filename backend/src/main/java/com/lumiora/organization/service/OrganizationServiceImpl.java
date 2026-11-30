package com.lumiora.organization.service;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.auth.repository.RefreshTokenRepository;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.organization.OrganizationCreateRequest;
import com.lumiora.dto.organization.OrganizationResponse;
import com.lumiora.dto.organization.OrganizationUpdateRequest;
import com.lumiora.entity.auth.User;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.organization.entity.Organization;
import com.lumiora.organization.repository.OrganizationRepository;
import com.lumiora.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class OrganizationServiceImpl implements OrganizationService {

    private static final String ENTITY = "Organization";

    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;

    @Override
    public OrganizationResponse create(OrganizationCreateRequest request) {
        String name = request.getName().trim();
        String code = request.getCode().trim().toUpperCase();

        if (organizationRepository.existsByName(name)) {
            throw new ConflictException("An organization with this name already exists");
        }
        if (organizationRepository.existsByCode(code)) {
            throw new ConflictException("An organization with this code already exists");
        }

        Organization organization = new Organization();
        organization.setName(name);
        organization.setCode(code);
        organization.setEmail(request.getEmail());
        organization.setPhone(request.getPhone());
        organization.setAddress(request.getAddress());
        organization.setActive(true);

        Organization saved = organizationRepository.save(organization);
        auditService.log(AuditAction.CREATE, ENTITY, saved.getId(), saved.getId(), "Created " + name);
        return OrganizationResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrganizationResponse> list(Boolean active) {
        List<Organization> organizations = active == null
                ? organizationRepository.findAllByOrderByNameAsc()
                : organizationRepository.findAllByActiveOrderByNameAsc(active);
        return organizations.stream().map(OrganizationResponse::from).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public OrganizationResponse get(Long id) {
        return OrganizationResponse.from(find(id));
    }

    @Override
    @Transactional(readOnly = true)
    public OrganizationResponse current() {
        return OrganizationResponse.from(find(currentUserService.requireOrganizationId()));
    }

    @Override
    public OrganizationResponse update(Long id, OrganizationUpdateRequest request) {
        Organization organization = find(id);

        if (request.getName() != null) {
            String name = request.getName().trim();
            if (!name.equals(organization.getName())
                    && organizationRepository.existsByNameAndIdNot(name, id)) {
                throw new ConflictException("An organization with this name already exists");
            }
            organization.setName(name);
        }
        if (request.getCode() != null) {
            String code = request.getCode().trim().toUpperCase();
            if (!code.equals(organization.getCode())
                    && organizationRepository.existsByCodeAndIdNot(code, id)) {
                throw new ConflictException("An organization with this code already exists");
            }
            organization.setCode(code);
        }
        if (request.getEmail() != null) {
            organization.setEmail(request.getEmail());
        }
        if (request.getPhone() != null) {
            organization.setPhone(request.getPhone());
        }
        if (request.getAddress() != null) {
            organization.setAddress(request.getAddress());
        }

        auditService.log(AuditAction.UPDATE, ENTITY, id, id, "Updated organization details");
        return OrganizationResponse.from(organization);
    }

    /**
     * Deactivating an organization immediately blocks its users: logins are
     * refused, existing access tokens stop working and refresh tokens are
     * revoked.
     */
    @Override
    public void setActive(Long id, boolean active) {
        Organization organization = find(id);
        if (organization.isActive() == active) {
            return;
        }
        organization.setActive(active);

        if (!active) {
            LocalDateTime now = LocalDateTime.now();
            for (User user : userRepository.findAllByOrganization_Id(id)) {
                refreshTokenRepository.revokeAllForUser(user.getId(), now);
            }
        }
        auditService.log(AuditAction.STATUS_CHANGE, ENTITY, id, id,
                active ? "Organization activated" : "Organization deactivated");
    }

    private Organization find(Long id) {
        return organizationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found with id: " + id));
    }
}
