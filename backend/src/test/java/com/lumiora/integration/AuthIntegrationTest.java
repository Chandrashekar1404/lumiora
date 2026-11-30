package com.lumiora.integration;

import com.lumiora.entity.auth.User;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthIntegrationTest extends IntegrationTestBase {

    @Test
    void loginReturnsTokensAndCurrentUser() throws Exception {
        Organization organization = organization();
        User admin = user("ADMIN", organization);

        var login = postAs(null, json("email", admin.getEmail(), "password", PASSWORD), "/api/auth/login")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.data.user.organizationId").value(organization.getId()));

        String token = read(login, "$.data.token");
        getAs(token, "/api/auth/me")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value(admin.getEmail()))
                .andExpect(jsonPath("$.data.role").value("ADMIN"));
    }

    @Test
    void wrongPasswordIs401AndRepeatedFailuresLockTheAccount() throws Exception {
        User admin = user("ADMIN", organization());
        String wrong = json("email", admin.getEmail(), "password", "Wrong12345");

        // max-failed-logins is 3 in the test profile
        for (int attempt = 0; attempt < 3; attempt++) {
            postAs(null, wrong, "/api/auth/login")
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.success").value(false));
        }

        postAs(null, json("email", admin.getEmail(), "password", PASSWORD), "/api/auth/login")
                .andExpect(status().isLocked());
    }

    @Test
    void unknownEmailIs401NotServerError() throws Exception {
        postAs(null, json("email", "nobody@test.lumiora", "password", PASSWORD), "/api/auth/login")
                .andExpect(status().isUnauthorized());
    }

    @Test
    void protectedEndpointsReturnJson401And403() throws Exception {
        getAs(null, "/api/users")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        String studentToken = login(user("STUDENT", organization()));
        getAs(studentToken, "/api/users")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    // Runs with real commits: bulk token revocation must be visible to later requests.
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void refreshTokensRotateAndReuseRevokesTheSession() throws Exception {
        User admin = user("ADMIN", organization());
        var login = postAs(null, json("email", admin.getEmail(), "password", PASSWORD), "/api/auth/login");
        String first = read(login, "$.data.refreshToken");

        var refreshed = postAs(null, json("refreshToken", first), "/api/auth/refresh").andExpect(status().isOk());
        String second = read(refreshed, "$.data.refreshToken");
        assertThat(second).isNotEqualTo(first);

        // Replaying the rotated token is treated as theft: everything is revoked.
        postAs(null, json("refreshToken", first), "/api/auth/refresh").andExpect(status().isUnauthorized());
        postAs(null, json("refreshToken", second), "/api/auth/refresh").andExpect(status().isUnauthorized());
    }

    @Test
    // Runs with real commits: bulk token revocation must be visible to later requests.
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void changePasswordRequiresCurrentPasswordAndEndsOtherSessions() throws Exception {
        User admin = user("ADMIN", organization());
        var login = postAs(null, json("email", admin.getEmail(), "password", PASSWORD), "/api/auth/login");
        String token = read(login, "$.data.token");
        String oldRefresh = read(login, "$.data.refreshToken");

        postAs(token, json("currentPassword", "Nope12345", "newPassword", "NewPassword1"), "/api/auth/change-password")
                .andExpect(status().isBadRequest());

        postAs(token, json("currentPassword", PASSWORD, "newPassword", "weak"), "/api/auth/change-password")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.newPassword").exists());

        postAs(token, json("currentPassword", PASSWORD, "newPassword", "NewPassword1"), "/api/auth/change-password")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty());

        postAs(null, json("refreshToken", oldRefresh), "/api/auth/refresh").andExpect(status().isUnauthorized());
        postAs(null, json("email", admin.getEmail(), "password", "NewPassword1"), "/api/auth/login")
                .andExpect(status().isOk());
    }

    @Test
    void forgotPasswordNeverRevealsWhetherAnAccountExists() throws Exception {
        postAs(null, json("email", "nobody@test.lumiora"), "/api/auth/forgot-password").andExpect(status().isOk());
        postAs(null, json("token", "invalid", "newPassword", "Password999"), "/api/auth/reset-password")
                .andExpect(status().isBadRequest());
    }

    @Test
    void deactivatedOrganizationBlocksLogin() throws Exception {
        Organization organization = organization();
        User admin = user("ADMIN", organization);
        organization.setActive(false);
        organizationRepository.save(organization);

        postAs(null, json("email", admin.getEmail(), "password", PASSWORD), "/api/auth/login")
                .andExpect(status().isForbidden());
    }

    @Test
    void malformedBodyIs400() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest());
    }
}
