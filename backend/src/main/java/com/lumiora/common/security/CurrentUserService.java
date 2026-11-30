package com.lumiora.common.security;

import com.lumiora.common.constants.RoleConstants;
import com.lumiora.entity.auth.User;
import com.lumiora.exception.ForbiddenException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.exception.UnauthorizedException;
import com.lumiora.organization.entity.Organization;
import com.lumiora.organization.repository.OrganizationRepository;
import com.lumiora.repository.UserRepository;
import com.lumiora.security.AuthenticatedUser;

import lombok.RequiredArgsConstructor;

import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Objects;

/**
 * Single place to answer "who is calling and which organization may they
 * touch". Every service uses this instead of re-implementing role and
 * organization checks.
 *
 * <p>Organization scoping rules:
 * <ul>
 *   <li>SUPER_ADMIN works across all organizations. For reads, a null scope
 *       means "all"; for writes the organization must be given explicitly.</li>
 *   <li>Every other role is confined to its own organization.</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
public class CurrentUserService {

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;

    // ------------------------------------------------------------------
    // Identity
    // ------------------------------------------------------------------

    public AuthenticatedUser getPrincipal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || authentication instanceof AnonymousAuthenticationToken
                || !(authentication.getPrincipal() instanceof AuthenticatedUser principal)) {
            throw new UnauthorizedException();
        }
        return principal;
    }

    public boolean isAuthenticated() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser;
    }

    public Long getCurrentUserId() {
        return getPrincipal().getId();
    }

    /** Loads the calling user's entity (role and organization fetched). */
    public User getCurrentUser() {
        AuthenticatedUser principal = getPrincipal();
        return userRepository.findWithOrganizationByEmail(principal.getUsername())
                .orElseThrow(UnauthorizedException::new);
    }

    public String getRole() {
        return getPrincipal().getRole();
    }

    public boolean hasRole(String role) {
        return isAuthenticated() && Objects.equals(getPrincipal().getRole(), role);
    }

    public boolean hasAnyRole(String... roles) {
        if (!isAuthenticated()) {
            return false;
        }
        String current = getPrincipal().getRole();
        return Arrays.asList(roles).contains(current);
    }

    public boolean isSuperAdmin() {
        return hasRole(RoleConstants.SUPER_ADMIN);
    }

    public boolean isAdminOrAbove() {
        return hasAnyRole(RoleConstants.SUPER_ADMIN, RoleConstants.ADMIN);
    }

    public void requireAnyRole(String... roles) {
        if (!hasAnyRole(roles)) {
            throw new ForbiddenException();
        }
    }

    // ------------------------------------------------------------------
    // Organization scope
    // ------------------------------------------------------------------

    /**
     * Organization of the caller. Fails with 403 when the caller (e.g. a
     * SUPER_ADMIN or a misconfigured account) has no organization.
     */
    public Long requireOrganizationId() {
        Long organizationId = getPrincipal().getOrganizationId();
        if (organizationId == null) {
            throw new ForbiddenException("Your account is not assigned to an organization");
        }
        return organizationId;
    }

    /**
     * Scope for read queries: null for SUPER_ADMIN (all organizations),
     * otherwise the caller's own organization.
     */
    public Long readScope() {
        return isSuperAdmin() ? null : requireOrganizationId();
    }

    /**
     * Scope for read queries where a SUPER_ADMIN may narrow results to one
     * organization via a request parameter. Other roles always get their own
     * organization; a mismatching request is rejected.
     */
    public Long readScope(Long requestedOrganizationId) {
        if (isSuperAdmin()) {
            return requestedOrganizationId;
        }
        Long own = requireOrganizationId();
        if (requestedOrganizationId != null && !own.equals(requestedOrganizationId)) {
            throw new ForbiddenException("You cannot access data of another organization");
        }
        return own;
    }

    /**
     * Resolves the organization a new record should belong to. SUPER_ADMIN
     * must name one; everyone else gets their own and may not name another.
     */
    public Organization resolveOrganizationForWrite(Long requestedOrganizationId) {
        Long organizationId;
        if (isSuperAdmin()) {
            if (requestedOrganizationId == null) {
                throw new com.lumiora.exception.BadRequestException(
                        "organizationId is required for SUPER_ADMIN");
            }
            organizationId = requestedOrganizationId;
        } else {
            organizationId = readScope(requestedOrganizationId);
        }
        Organization organization = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new ResourceNotFoundException("Organization not found: " + organizationId));
        if (!organization.isActive()) {
            throw new ForbiddenException("Organization is inactive");
        }
        return organization;
    }

    /**
     * Throws 404 (not 403, to avoid leaking existence) when a record belongs
     * to an organization outside the caller's scope.
     */
    public void assertInScope(Long recordOrganizationId, String notFoundMessage) {
        if (isSuperAdmin()) {
            return;
        }
        if (recordOrganizationId == null || !recordOrganizationId.equals(requireOrganizationId())) {
            throw new ResourceNotFoundException(notFoundMessage);
        }
    }

    public void assertInScope(Organization organization, String notFoundMessage) {
        assertInScope(organization == null ? null : organization.getId(), notFoundMessage);
    }
}
