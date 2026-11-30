package com.lumiora.integration;

import com.lumiora.course.entity.Course;
import com.lumiora.entity.auth.User;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class OrganizationScopeIntegrationTest extends IntegrationTestBase {

    @Test
    void superAdminSeesCoursesOfEveryOrganization() throws Exception {
        Course a = course(organization(), "1000.00");
        Course b = course(organization(), "2000.00");
        String token = login(user("SUPER_ADMIN", null));

        var response = getAs(token, "/api/courses?size=100&search=" + "C").andExpect(status().isOk());
        List<String> codes = read(response, "$.data.content[*].code");
        assertThat(codes).contains(a.getCode(), b.getCode());

        getAs(token, "/api/courses/{id}", b.getId()).andExpect(status().isOk());
    }

    @Test
    void adminIsConfinedToOwnOrganization() throws Exception {
        Organization own = organization();
        Course foreign = course(organization(), "500.00");
        String token = login(user("ADMIN", own));

        getAs(token, "/api/courses/{id}", foreign.getId()).andExpect(status().isNotFound());
        putAs(token, json("name", "Hijacked"), "/api/courses/{id}", foreign.getId()).andExpect(status().isNotFound());

        postAs(token, json("name", "Data Science", "code", "ds-1", "fee", 15000), "/api/courses")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.organizationId").value(own.getId()))
                .andExpect(jsonPath("$.data.code").value("DS-1"));

        postAs(token, json("name", "Elsewhere", "code", "X1", "fee", 1, "organizationId", foreign.getOrganization().getId()),
                "/api/courses")
                .andExpect(status().isForbidden());
    }

    @Test
    void duplicateCourseCodeIs409() throws Exception {
        Organization organization = organization();
        String token = login(user("ADMIN", organization));
        String body = json("name", "Python", "code", "PY", "fee", 100);

        postAs(token, body, "/api/courses").andExpect(status().isCreated());
        postAs(token, body, "/api/courses").andExpect(status().isConflict());
    }

    @Test
    void partialUserUpdateKeepsOtherFieldsAndChecksPhoneUniqueness() throws Exception {
        Organization organization = organization();
        String token = login(user("ADMIN", organization));
        User trainer = user("TRAINER", organization);
        User other = user("TRAINER", organization);

        putAs(token, json("lastName", "Updated"), "/api/users/{id}", trainer.getId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.firstName").value(trainer.getFirstName()))
                .andExpect(jsonPath("$.data.lastName").value("Updated"))
                .andExpect(jsonPath("$.data.phone").value(trainer.getPhone()));

        putAs(token, json("phone", other.getPhone()), "/api/users/{id}", trainer.getId())
                .andExpect(status().isConflict());
    }

    @Test
    void adminCannotGrantSuperAdminOrSeeOtherOrganizationsUsers() throws Exception {
        Organization organization = organization();
        String token = login(user("ADMIN", organization));
        User foreign = user("STUDENT", organization());

        postAs(token, json("firstName", "Eve", "email", "eve" + System.nanoTime() + "@test.lumiora",
                "phone", "9123456789", "password", "Password123", "role", "SUPER_ADMIN"), "/api/users")
                .andExpect(status().isForbidden());

        getAs(token, "/api/users/{id}", foreign.getId()).andExpect(status().isNotFound());
    }

    @Test
    void validationErrorsListTheFields() throws Exception {
        String token = login(user("ADMIN", organization()));
        postAs(token, json("firstName", "", "email", "not-an-email", "phone", "12", "password", "x", "role", "TRAINER"),
                "/api/users")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.phone").exists())
                .andExpect(jsonPath("$.errors.password").exists());
    }

    @Test
    void publicCertificateVerificationNeedsNoLogin() throws Exception {
        getAs(null, "/api/certificates/verify/{number}", "DOES-NOT-EXIST")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false));
    }
}
