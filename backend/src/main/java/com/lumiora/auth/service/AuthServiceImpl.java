package com.lumiora.auth.service;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.auth.dto.AuthResponse;
import com.lumiora.auth.dto.ChangePasswordRequest;
import com.lumiora.auth.dto.CurrentUserResponse;
import com.lumiora.auth.dto.ForgotPasswordRequest;
import com.lumiora.auth.dto.LoginRequest;
import com.lumiora.auth.dto.LogoutRequest;
import com.lumiora.auth.dto.ResetPasswordRequest;
import com.lumiora.auth.dto.UpdateProfileRequest;
import com.lumiora.auth.entity.PasswordResetToken;
import com.lumiora.auth.entity.RefreshToken;
import com.lumiora.auth.repository.PasswordResetTokenRepository;
import com.lumiora.auth.repository.RefreshTokenRepository;
import com.lumiora.common.mail.EmailService;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.common.util.TokenGenerator;
import com.lumiora.entity.auth.User;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.UnauthorizedException;
import com.lumiora.repository.UserRepository;
import com.lumiora.security.AuthenticatedUser;
import com.lumiora.security.JwtService;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

@Service
public class AuthServiceImpl implements AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthServiceImpl.class);
    private static final String USER_ENTITY = "User";

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final EmailService emailService;

    private final long refreshTokenDays;
    private final int maxFailedLogins;
    private final long lockoutMinutes;
    private final long resetTokenMinutes;
    private final String frontendUrl;

    public AuthServiceImpl(
            AuthenticationManager authenticationManager,
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            JwtService jwtService,
            PasswordEncoder passwordEncoder,
            CurrentUserService currentUserService,
            AuditService auditService,
            EmailService emailService,
            @Value("${lumiora.jwt.refresh-expiration-days:7}") long refreshTokenDays,
            @Value("${lumiora.security.max-failed-logins:5}") int maxFailedLogins,
            @Value("${lumiora.security.lockout-minutes:15}") long lockoutMinutes,
            @Value("${lumiora.security.password-reset-minutes:30}") long resetTokenMinutes,
            @Value("${lumiora.app.frontend-url:http://localhost:5173}") String frontendUrl) {

        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
        this.currentUserService = currentUserService;
        this.auditService = auditService;
        this.emailService = emailService;
        this.refreshTokenDays = refreshTokenDays;
        this.maxFailedLogins = maxFailedLogins;
        this.lockoutMinutes = lockoutMinutes;
        this.resetTokenMinutes = resetTokenMinutes;
        this.frontendUrl = frontendUrl;
    }

    // ------------------------------------------------------------------
    // Login / refresh / logout
    // ------------------------------------------------------------------

    @Override
    @Transactional(noRollbackFor = BadCredentialsException.class)
    public AuthResponse login(LoginRequest request, String userAgent) {
        String email = request.email().trim();

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, request.password()));
        } catch (BadCredentialsException exception) {
            registerFailedLogin(email);
            throw exception;
        }

        AuthenticatedUser principal = (AuthenticatedUser) authentication.getPrincipal();
        User user = userRepository.findById(principal.getId()).orElseThrow(UnauthorizedException::new);

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastLoginAt(LocalDateTime.now());

        auditService.record(user.getId(), user.getEmail(), AuditAction.LOGIN, USER_ENTITY,
                user.getId(), organizationIdOf(user), "Successful login");

        return issueTokens(user, principal, userAgent);
    }

    private void registerFailedLogin(String email) {
        userRepository.findByEmail(email).ifPresent(user -> {
            int attempts = user.getFailedLoginAttempts() + 1;
            String details = "Failed login attempt " + attempts;
            if (attempts >= maxFailedLogins) {
                user.setLockedUntil(LocalDateTime.now().plusMinutes(lockoutMinutes));
                user.setFailedLoginAttempts(0);
                details += "; account locked for " + lockoutMinutes + " minutes";
            } else {
                user.setFailedLoginAttempts(attempts);
            }
            userRepository.save(user);
            auditService.record(user.getId(), user.getEmail(), AuditAction.LOGIN_FAILED, USER_ENTITY,
                    user.getId(), organizationIdOf(user), details);
        });
    }

    @Override
    @Transactional(noRollbackFor = UnauthorizedException.class)
    public AuthResponse refresh(String rawRefreshToken, String userAgent) {
        RefreshToken stored = refreshTokenRepository
                .findByTokenHash(TokenGenerator.sha256(rawRefreshToken))
                .orElseThrow(() -> new UnauthorizedException("Invalid refresh token"));

        User user = stored.getUser();

        if (stored.isRevoked()) {
            // A rotated token was presented again: assume theft, end every session.
            refreshTokenRepository.revokeAllForUser(user.getId(), LocalDateTime.now());
            log.warn("Reuse of revoked refresh token detected for user {}", user.getId());
            throw new UnauthorizedException("Refresh token has been revoked. Please log in again.");
        }
        if (stored.isExpired()) {
            throw new UnauthorizedException("Refresh token has expired. Please log in again.");
        }

        AuthenticatedUser principal = new AuthenticatedUser(user);
        if (!principal.isEnabled() || !principal.isAccountNonLocked()) {
            stored.setRevokedAt(LocalDateTime.now());
            throw new UnauthorizedException("Account is inactive or locked");
        }

        stored.setRevokedAt(LocalDateTime.now());
        return issueTokens(user, principal, userAgent);
    }

    @Override
    @Transactional
    public void logout(LogoutRequest request) {
        AuthenticatedUser principal = currentUserService.getPrincipal();

        if (request != null && request.allDevices()) {
            refreshTokenRepository.revokeAllForUser(principal.getId(), LocalDateTime.now());
        } else if (request != null && request.refreshToken() != null && !request.refreshToken().isBlank()) {
            refreshTokenRepository.findByTokenHash(TokenGenerator.sha256(request.refreshToken()))
                    .filter(token -> token.getUser().getId().equals(principal.getId()))
                    .filter(token -> !token.isRevoked())
                    .ifPresent(token -> token.setRevokedAt(LocalDateTime.now()));
        }

        auditService.record(principal.getId(), principal.getUsername(), AuditAction.LOGOUT, USER_ENTITY,
                principal.getId(), principal.getOrganizationId(),
                request != null && request.allDevices() ? "Logged out of all devices" : "Logged out");
    }

    // ------------------------------------------------------------------
    // Current user
    // ------------------------------------------------------------------

    @Override
    @Transactional(readOnly = true)
    public CurrentUserResponse me() {
        return CurrentUserResponse.from(currentUserService.getCurrentUser());
    }

    @Override
    @Transactional
    public CurrentUserResponse updateMe(UpdateProfileRequest request) {
        User user = currentUserService.getCurrentUser();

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
                throw new ConflictException("Phone number is already in use");
            }
            user.setPhone(request.phone());
        }

        User saved = userRepository.save(user);
        auditService.log(AuditAction.UPDATE, USER_ENTITY, saved.getId(), organizationIdOf(saved),
                "Updated own profile");
        return CurrentUserResponse.from(saved);
    }

    // ------------------------------------------------------------------
    // Passwords
    // ------------------------------------------------------------------

    @Override
    @Transactional
    public AuthResponse changePassword(ChangePasswordRequest request, String userAgent) {
        User user = currentUserService.getCurrentUser();

        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new BadRequestException("New password must be different from the current password");
        }

        applyNewPassword(user, request.newPassword());
        auditService.log(AuditAction.PASSWORD_CHANGE, USER_ENTITY, user.getId(), organizationIdOf(user),
                "Password changed; all sessions revoked");

        // Keep the caller signed in with fresh tokens; every other session is gone.
        return issueTokens(user, new AuthenticatedUser(user), userAgent);
    }

    @Override
    @Transactional
    public void forgotPassword(ForgotPasswordRequest request) {
        // Always succeed silently so the endpoint cannot be used to discover accounts.
        userRepository.findByEmail(request.email().trim())
                .filter(User::isActive)
                .ifPresent(user -> {
                    passwordResetTokenRepository.invalidateAllForUser(user.getId(), LocalDateTime.now());

                    String rawToken = TokenGenerator.randomToken(32);
                    PasswordResetToken token = new PasswordResetToken();
                    token.setUser(user);
                    token.setTokenHash(TokenGenerator.sha256(rawToken));
                    token.setExpiresAt(LocalDateTime.now().plusMinutes(resetTokenMinutes));
                    passwordResetTokenRepository.save(token);

                    String link = frontendUrl + "/reset-password?token=" + rawToken;
                    emailService.sendText(
                            user.getEmail(),
                            "Reset your Lumiora password",
                            "Hello " + user.getFirstName() + ",\n\n"
                                    + "We received a request to reset your Lumiora password. "
                                    + "Use the link below within " + resetTokenMinutes + " minutes:\n\n"
                                    + link + "\n\n"
                                    + "If you did not request this, you can ignore this email.\n\n"
                                    + "- Lumiora");

                    auditService.record(user.getId(), user.getEmail(), AuditAction.PASSWORD_RESET, USER_ENTITY,
                            user.getId(), organizationIdOf(user), "Password reset requested");
                });
    }

    @Override
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        PasswordResetToken token = passwordResetTokenRepository
                .findByTokenHash(TokenGenerator.sha256(request.token()))
                .filter(PasswordResetToken::isUsable)
                .orElseThrow(() -> new BadRequestException("Reset link is invalid or has expired"));

        User user = token.getUser();
        token.setUsedAt(LocalDateTime.now());
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        applyNewPassword(user, request.newPassword());

        auditService.record(user.getId(), user.getEmail(), AuditAction.PASSWORD_RESET, USER_ENTITY,
                user.getId(), organizationIdOf(user), "Password reset completed");
    }

    private void applyNewPassword(User user, String newPassword) {
        user.setPassword(passwordEncoder.encode(newPassword));
        // Truncated to seconds because JWT "iat" has second precision.
        user.setPasswordChangedAt(LocalDateTime.now().truncatedTo(ChronoUnit.SECONDS));
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(user.getId(), LocalDateTime.now());
    }

    // ------------------------------------------------------------------
    // Housekeeping
    // ------------------------------------------------------------------

    /** Purges expired refresh and reset tokens nightly. */
    @Scheduled(cron = "${lumiora.security.token-cleanup-cron:0 30 2 * * *}")
    @Transactional
    public void purgeExpiredTokens() {
        LocalDateTime cutoff = LocalDateTime.now().minusDays(1);
        int refresh = refreshTokenRepository.deleteExpiredBefore(cutoff);
        int reset = passwordResetTokenRepository.deleteExpiredBefore(cutoff);
        if (refresh + reset > 0) {
            log.info("Purged {} expired refresh tokens and {} reset tokens", refresh, reset);
        }
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private AuthResponse issueTokens(User user, AuthenticatedUser principal, String userAgent) {
        String accessToken = jwtService.generateToken(principal);

        String rawRefreshToken = TokenGenerator.randomToken(48);
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setTokenHash(TokenGenerator.sha256(rawRefreshToken));
        refreshToken.setExpiresAt(LocalDateTime.now().plusDays(refreshTokenDays));
        refreshToken.setUserAgent(userAgent == null ? null
                : userAgent.substring(0, Math.min(userAgent.length(), 255)));
        refreshTokenRepository.save(refreshToken);

        return new AuthResponse(
                accessToken,
                rawRefreshToken,
                "Bearer",
                jwtService.getExpirationSeconds(),
                user.getEmail(),
                user.getRole().getName(),
                CurrentUserResponse.from(user));
    }

    private Long organizationIdOf(User user) {
        return user.getOrganization() != null ? user.getOrganization().getId() : null;
    }
}
