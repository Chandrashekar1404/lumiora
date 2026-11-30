package com.lumiora.unit;

import com.lumiora.common.util.TokenGenerator;
import com.lumiora.common.validation.PasswordPolicy;
import com.lumiora.entity.auth.Role;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.organization.entity.Organization;
import com.lumiora.security.AuthenticatedUser;
import com.lumiora.security.JwtService;

import io.jsonwebtoken.Claims;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SecurityPrimitivesTest {

    private static final String SECRET = "unit-test-secret-unit-test-secret-0123456789";

    private User user(boolean orgActive) {
        Role role = new Role();
        role.setName("ADMIN");
        Organization organization = new Organization();
        organization.setId(7L);
        organization.setActive(orgActive);
        User user = new User();
        user.setId(42L);
        user.setEmail("admin@example.com");
        user.setPassword("hash");
        user.setFirstName("Ada");
        user.setStatus(UserStatus.ACTIVE);
        user.setRole(role);
        user.setOrganization(organization);
        return user;
    }

    @Test
    void jwtRoundTripCarriesIdentity() {
        JwtService jwt = new JwtService(SECRET, 60_000);
        String token = jwt.generateToken(new AuthenticatedUser(user(true)));

        Optional<Claims> claims = jwt.parseAccessToken(token);
        assertThat(claims).isPresent();
        assertThat(claims.get().getSubject()).isEqualTo("admin@example.com");
        assertThat(claims.get().get("uid", Long.class)).isEqualTo(42L);
        assertThat(claims.get().get("org", Long.class)).isEqualTo(7L);
    }

    @Test
    void tamperedExpiredOrForeignTokensAreRejected() {
        JwtService jwt = new JwtService(SECRET, 60_000);
        String token = jwt.generateToken(new AuthenticatedUser(user(true)));

        assertThat(jwt.parseAccessToken(token + "x")).isEmpty();
        assertThat(jwt.parseAccessToken("not-a-jwt")).isEmpty();

        JwtService other = new JwtService("another-secret-another-secret-0123456789", 60_000);
        assertThat(other.parseAccessToken(token)).isEmpty();

        JwtService expired = new JwtService(SECRET, -1_000);
        assertThat(jwt.parseAccessToken(expired.generateToken(new AuthenticatedUser(user(true))))).isEmpty();
    }

    @Test
    void shortSecretsAreRefused() {
        assertThatThrownBy(() -> new JwtService("too-short", 1000)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void inactiveOrganizationDisablesUser() {
        assertThat(new AuthenticatedUser(user(true)).isEnabled()).isTrue();
        assertThat(new AuthenticatedUser(user(false)).isEnabled()).isFalse();
    }

    @Test
    void lockoutAndPasswordChangeAreReflected() {
        User locked = user(true);
        locked.setLockedUntil(LocalDateTime.now().plusMinutes(5));
        assertThat(new AuthenticatedUser(locked).isAccountNonLocked()).isFalse();

        User changed = user(true);
        changed.setPasswordChangedAt(LocalDateTime.now());
        AuthenticatedUser principal = new AuthenticatedUser(changed);
        long now = System.currentTimeMillis() / 1000;
        assertThat(principal.isTokenIssuedBeforePasswordChange(now - 3600)).isTrue();
        assertThat(principal.isTokenIssuedBeforePasswordChange(now + 5)).isFalse();
    }

    @Test
    void tokensAreRandomAndHashedDeterministically() {
        String a = TokenGenerator.randomToken(32);
        String b = TokenGenerator.randomToken(32);
        assertThat(a).isNotEqualTo(b);
        assertThat(TokenGenerator.sha256(a)).hasSize(64).isEqualTo(TokenGenerator.sha256(a));
    }

    @Test
    void passwordPolicyRequiresLetterAndDigit() {
        assertThat("Secret123").matches(PasswordPolicy.REGEX);
        assertThat("onlyletters").doesNotMatch(PasswordPolicy.REGEX);
        assertThat("12345678").doesNotMatch(PasswordPolicy.REGEX);
        assertThat("a1").doesNotMatch(PasswordPolicy.REGEX);
    }
}
