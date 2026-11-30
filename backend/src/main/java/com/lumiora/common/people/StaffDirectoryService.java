package com.lumiora.common.people;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.auth.dto.UpdateProfileRequest;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.dto.user.UserResponse;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.exception.ForbiddenException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.repository.UserRepository;
import com.lumiora.service.UserService;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Shared listing/self-service logic for staff roles without a dedicated
 * profile (ACCOUNTANT, COUNSELOR): admins manage everyone in scope, a staff
 * member may only read and update themselves.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class StaffDirectoryService {

    private final UserRepository userRepository;
    private final UserService userService;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> search(
            String role, Long organizationId, UserStatus status, String search, Pageable pageable) {

        if (currentUserService.hasRole(role)) {
            throw new ForbiddenException("You can only view your own record");
        }
        Long scope = currentUserService.readScope(organizationId);
        return PageResponse.of(userRepository.search(scope, role, status, search, pageable), UserResponse::from);
    }

    @Transactional(readOnly = true)
    public UserResponse me(String role) {
        if (!currentUserService.hasRole(role)) {
            throw new ForbiddenException("This endpoint is for " + role + " users");
        }
        return UserResponse.from(currentUserService.getCurrentUser());
    }

    @Transactional(readOnly = true)
    public UserResponse get(String role, Long id) {
        return UserResponse.from(requireViewable(role, id));
    }

    public UserResponse update(String role, Long id, UpdateProfileRequest request) {
        User user = requireViewable(role, id);
        boolean self = currentUserService.hasRole(role);
        if (self && (request.firstName() != null || request.lastName() != null)) {
            throw new ForbiddenException("Contact your administrator to change your name");
        }
        User saved = userService.updateBasicInfo(user, request);
        auditService.log(AuditAction.UPDATE, "User", id,
                saved.getOrganization() != null ? saved.getOrganization().getId() : null,
                role + " details updated");
        return UserResponse.from(saved);
    }

    /** Staff may only access themselves; admins anyone of that role in scope. */
    @Transactional(readOnly = true)
    public User requireViewable(String role, Long id) {
        if (currentUserService.hasRole(role)) {
            if (!id.equals(currentUserService.getCurrentUserId())) {
                throw new ResourceNotFoundException("User not found with id: " + id);
            }
            return currentUserService.getCurrentUser();
        }
        return userService.requireManagedUser(id, role);
    }
}
