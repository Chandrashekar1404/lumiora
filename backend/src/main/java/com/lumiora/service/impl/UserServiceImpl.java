package com.lumiora.service.impl;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.auth.dto.ForgotPasswordRequest;
import com.lumiora.auth.repository.RefreshTokenRepository;
import com.lumiora.auth.service.AuthService;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.mail.EmailService;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.dto.user.UserCreateRequest;
import com.lumiora.dto.user.UserResponse;
import com.lumiora.dto.user.UserUpdateRequest;
import com.lumiora.entity.auth.Role;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ForbiddenException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.organization.entity.Organization;
import com.lumiora.repository.RoleRepository;
import com.lumiora.repository.UserRepository;
import com.lumiora.service.UserService;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;

@Service
@Transactional
public class UserServiceImpl implements UserService {

    private static final String ENTITY = "User";

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final CurrentUserService currentUserService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AuditService auditService;
    private final EmailService emailService;
    private final AuthService authService;
    private final String frontendUrl;

    public UserServiceImpl(
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder,
            CurrentUserService currentUserService,
            RefreshTokenRepository refreshTokenRepository,
            AuditService auditService,
            EmailService emailService,
            @Lazy AuthService authService,
            @Value("${lumiora.app.frontend-url:http://localhost:5173}") String frontendUrl) {

        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.currentUserService = currentUserService;
        this.refreshTokenRepository = refreshTokenRepository;
        this.auditService = auditService;
        this.emailService = emailService;
        this.authService = authService;
        this.frontendUrl = frontendUrl;
    }

    // ------------------------------------------------------------------
    // Basic persistence
    // ------------------------------------------------------------------

    @Override
    public User save(User user) {
        return userRepository.save(user);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean existsByEmail(String email) {
        return userRepository.existsByEmail(email);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(email);
    }

    // ------------------------------------------------------------------
    // Administration
    // ------------------------------------------------------------------

    @Override
    public UserResponse create(UserCreateRequest request) {
        String roleName = normalizeRole(request.getRole());
        assertCallerMayAssignRole(roleName);

        String email = request.getEmail().trim();
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("A user with this email already exists");
        }
        if (userRepository.existsByPhone(request.getPhone())) {
            throw new ConflictException("A user with this phone number already exists");
        }

        Organization organization = null;
        if (!RoleConstants.SUPER_ADMIN.equals(roleName)) {
            organization = currentUserService.resolveOrganizationForWrite(request.getOrganizationId());
        }

        User user = new User();
        user.setFirstName(request.getFirstName().trim());
        user.setLastName(request.getLastName() == null ? null : request.getLastName().trim());
        user.setEmail(email);
        user.setPhone(request.getPhone());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(findRole(roleName));
        user.setOrganization(organization);
        user.setStatus(UserStatus.ACTIVE);

        User saved = userRepository.save(user);
        auditService.log(AuditAction.CREATE, ENTITY, saved.getId(), organizationIdOf(saved),
                "Created " + roleName + " " + saved.getEmail());

        if (!Boolean.FALSE.equals(request.getSendWelcomeEmail())) {
            emailService.sendText(
                    saved.getEmail(),
                    "Welcome to Lumiora",
                    "Hello " + saved.getFirstName() + ",\n\n"
                            + "An account has been created for you"
                            + (organization != null ? " at " + organization.getName() : "") + ".\n"
                            + "Sign in at " + frontendUrl + " with this email address. "
                            + "Your administrator will share your initial password; you can change it "
                            + "after signing in, or use \"Forgot password\" to set your own.\n\n- Lumiora");
        }
        return UserResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<UserResponse> search(
            Long organizationId, String role, UserStatus status, String search, Pageable pageable) {

        Long scope = currentUserService.readScope(organizationId);
        String roleFilter = role == null || role.isBlank() ? null : normalizeRole(role);
        return PageResponse.of(
                userRepository.search(scope, roleFilter, status, search, pageable),
                UserResponse::from);
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse get(Long id) {
        return UserResponse.from(findManageable(id));
    }

    @Override
    public UserResponse update(Long id, UserUpdateRequest request) {
        User user = findManageable(id);
        boolean self = Objects.equals(user.getId(), currentUserService.getCurrentUserId());

        if (request.getFirstName() != null) {
            if (request.getFirstName().isBlank()) {
                throw new BadRequestException("First name cannot be blank");
            }
            user.setFirstName(request.getFirstName().trim());
        }
        if (request.getLastName() != null) {
            user.setLastName(request.getLastName().trim());
        }
        if (request.getEmail() != null && !request.getEmail().equalsIgnoreCase(user.getEmail())) {
            if (userRepository.existsByEmailAndIdNot(request.getEmail().trim(), id)) {
                throw new ConflictException("A user with this email already exists");
            }
            user.setEmail(request.getEmail().trim());
            // Email is the login name: force existing sessions to sign in again.
            refreshTokenRepository.revokeAllForUser(id, LocalDateTime.now());
        }
        if (request.getPhone() != null && !request.getPhone().equals(user.getPhone())) {
            if (userRepository.existsByPhoneAndIdNot(request.getPhone(), id)) {
                throw new ConflictException("A user with this phone number already exists");
            }
            user.setPhone(request.getPhone());
        }
        if (request.getRole() != null && !request.getRole().isBlank()) {
            String roleName = normalizeRole(request.getRole());
            if (!roleName.equals(user.getRole().getName())) {
                if (self) {
                    throw new BadRequestException("You cannot change your own role");
                }
                assertCallerMayAssignRole(roleName);
                if (RoleConstants.SUPER_ADMIN.equals(roleName) != (user.getOrganization() == null)) {
                    throw new BadRequestException(
                            "SUPER_ADMIN accounts have no organization; other roles require one");
                }
                user.setRole(findRole(roleName));
                refreshTokenRepository.revokeAllForUser(id, LocalDateTime.now());
            }
        }
        if (request.getStatus() != null && request.getStatus() != user.getStatus()) {
            applyStatus(user, request.getStatus(), self);
        }

        auditService.log(AuditAction.UPDATE, ENTITY, id, organizationIdOf(user), "Updated user details");
        return UserResponse.from(user);
    }

    @Override
    public void setStatus(Long id, UserStatus status) {
        User user = findManageable(id);
        boolean self = Objects.equals(user.getId(), currentUserService.getCurrentUserId());
        if (user.getStatus() != status) {
            applyStatus(user, status, self);
        }
    }

    private void applyStatus(User user, UserStatus status, boolean self) {
        if (self && status != UserStatus.ACTIVE) {
            throw new BadRequestException("You cannot deactivate or lock your own account");
        }
        user.setStatus(status);
        if (status != UserStatus.ACTIVE) {
            refreshTokenRepository.revokeAllForUser(user.getId(), LocalDateTime.now());
        }
        auditService.log(AuditAction.STATUS_CHANGE, ENTITY, user.getId(), organizationIdOf(user),
                "Status changed to " + status);
    }

    @Override
    public void unlock(Long id) {
        User user = findManageable(id);
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        if (user.getStatus() == UserStatus.LOCKED) {
            user.setStatus(UserStatus.ACTIVE);
        }
        auditService.log(AuditAction.STATUS_CHANGE, ENTITY, id, organizationIdOf(user), "Account unlocked");
    }

    @Override
    public void setPassword(Long id, String newPassword) {
        User user = findManageable(id);
        user.setPassword(passwordEncoder.encode(newPassword));
        user.setPasswordChangedAt(LocalDateTime.now().truncatedTo(ChronoUnit.SECONDS));
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        refreshTokenRepository.revokeAllForUser(id, LocalDateTime.now());
        auditService.log(AuditAction.PASSWORD_RESET, ENTITY, id, organizationIdOf(user),
                "Password set by administrator");
    }

    @Override
    public void sendPasswordReset(Long id) {
        User user = findManageable(id);
        authService.forgotPassword(new ForgotPasswordRequest(user.getEmail()));
    }

    @Override
    @Transactional(readOnly = true)
    public User requireManagedUser(Long id, String expectedRole) {
        User user = userRepository.findById(id)
                .filter(candidate -> candidate.getRole() != null
                        && expectedRole.equals(candidate.getRole().getName()))
                .orElseThrow(() -> new ResourceNotFoundException(
                        capitalize(expectedRole) + " not found with id: " + id));
        currentUserService.assertInScope(user.getOrganization(),
                capitalize(expectedRole) + " not found with id: " + id);
        return user;
    }

    @Override
    public User updateBasicInfo(User user, com.lumiora.auth.dto.UpdateProfileRequest request) {
        if (request == null) {
            return user;
        }
        if (request.firstName() != null) {
            if (request.firstName().isBlank()) {
                throw new BadRequestException("First name cannot be blank");
            }
            user.setFirstName(request.firstName().trim());
        }
        if (request.lastName() != null) {
            user.setLastName(request.lastName().trim());
        }
        if (request.phone() != null && !request.phone().equals(user.getPhone())) {
            if (userRepository.existsByPhoneAndIdNot(request.phone(), user.getId())) {
                throw new ConflictException("A user with this phone number already exists");
            }
            user.setPhone(request.phone());
        }
        return userRepository.save(user);
    }

    @Override
    @Transactional(readOnly = true)
    public User requireActiveMember(Long userId, Long organizationId, String expectedRole) {
        User user = userRepository.findByIdAndOrganization_Id(userId, organizationId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        capitalize(expectedRole) + " not found in this organization: " + userId));
        if (user.getRole() == null || !expectedRole.equals(user.getRole().getName())) {
            throw new BadRequestException("Selected user is not a " + expectedRole);
        }
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new BadRequestException(capitalize(expectedRole) + " is not active");
        }
        return user;
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    /**
     * Users the caller may administer: SUPER_ADMIN sees everyone; ADMIN sees
     * users of their organization except SUPER_ADMINs.
     */
    private User findManageable(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        currentUserService.assertInScope(user.getOrganization(), "User not found with id: " + id);
        if (!currentUserService.isSuperAdmin()
                && RoleConstants.SUPER_ADMIN.equals(user.getRole().getName())) {
            throw new ResourceNotFoundException("User not found with id: " + id);
        }
        return user;
    }

    private void assertCallerMayAssignRole(String roleName) {
        if (RoleConstants.SUPER_ADMIN.equals(roleName) && !currentUserService.isSuperAdmin()) {
            throw new ForbiddenException("You cannot assign the SUPER_ADMIN role");
        }
    }

    private String normalizeRole(String role) {
        String normalized = role.trim().toUpperCase(Locale.ROOT);
        if (!RoleConstants.ALL.contains(normalized)) {
            throw new BadRequestException("Unknown role: " + role + ". Allowed: " + RoleConstants.ALL);
        }
        return normalized;
    }

    private Role findRole(String roleName) {
        return roleRepository.findByName(roleName)
                .orElseThrow(() -> new IllegalStateException("Role is not initialized: " + roleName));
    }

    private Long organizationIdOf(User user) {
        return user.getOrganization() != null ? user.getOrganization().getId() : null;
    }

    private static String capitalize(String role) {
        String lower = role.toLowerCase(Locale.ROOT);
        return Character.toUpperCase(lower.charAt(0)) + lower.substring(1);
    }
}
