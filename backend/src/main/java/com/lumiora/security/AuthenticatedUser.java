package com.lumiora.security;

import com.lumiora.entity.auth.User;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;

/**
 * Security principal built from a {@link User}. Carries the identifiers most
 * endpoints need (user id, role, organization) so they don't have to be
 * re-queried on every request.
 */
public class AuthenticatedUser implements UserDetails {

    private final Long id;
    private final String email;
    private final String password;
    private final String role;
    private final Long organizationId;
    private final boolean enabled;
    private final boolean locked;
    private final Long passwordChangedAtEpochSecond;

    public AuthenticatedUser(User user) {
        this.id = user.getId();
        this.email = user.getEmail();
        this.password = user.getPassword();
        this.role = user.getRole().getName();
        this.organizationId = user.getOrganization() != null ? user.getOrganization().getId() : null;
        boolean organizationActive = user.getOrganization() == null || user.getOrganization().isActive();
        this.enabled = user.isActive() && organizationActive;
        this.locked = user.isTemporarilyLocked();
        LocalDateTime changedAt = user.getPasswordChangedAt();
        this.passwordChangedAtEpochSecond = changedAt == null
                ? null
                : changedAt.atZone(ZoneId.systemDefault()).toEpochSecond();
    }

    public Long getId() {
        return id;
    }

    public String getRole() {
        return role;
    }

    public Long getOrganizationId() {
        return organizationId;
    }

    /**
     * True when a token issued at {@code issuedAtEpochSecond} predates the last
     * password change and must therefore be rejected.
     */
    public boolean isTokenIssuedBeforePasswordChange(long issuedAtEpochSecond) {
        return passwordChangedAtEpochSecond != null && issuedAtEpochSecond < passwordChangedAtEpochSecond;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role));
    }

    @Override
    public String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return !locked;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }
}
