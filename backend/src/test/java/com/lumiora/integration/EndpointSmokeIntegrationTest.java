package com.lumiora.integration;

import com.lumiora.batch.entity.Batch;
import com.lumiora.entity.auth.User;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Calls every list, dashboard and report endpoint for each role so that all
 * custom JPQL queries are executed against MySQL at least once.
 */
class EndpointSmokeIntegrationTest extends IntegrationTestBase {

    private static final List<String> ADMIN_GETS = List.of(
            "/api/organizations/current",
            "/api/users", "/api/users?role=STUDENT&status=ACTIVE&search=a&sort=createdAt,desc",
            "/api/courses", "/api/batches", "/api/batches?status=ONGOING",
            "/api/enrollments", "/api/attendance", "/api/attendance/summary",
            "/api/fees", "/api/fees?overdue=true", "/api/fees/summary", "/api/payments",
            "/api/leads", "/api/leads/follow-ups", "/api/leads/stats",
            "/api/students", "/api/trainers", "/api/accountants", "/api/counselors",
            "/api/dashboard", "/api/dashboard/finance", "/api/dashboard/me",
            "/api/reports/overview", "/api/reports/finance", "/api/reports/attendance",
            "/api/reports/enrollments", "/api/reports/leads?fromDate=2020-01-01&toDate=2030-12-31",
            "/api/audit-logs", "/api/notifications", "/api/timetable", "/api/exams", "/api/assignments",
            "/api/materials", "/api/certificates", "/api/documents");

    @Test
    void adminEndpointsRespond() throws Exception {
        Organization organization = organization();
        batch(course(organization, "100.00"), user("TRAINER", organization), 10);
        String token = login(user("ADMIN", organization));
        for (String url : ADMIN_GETS) {
            getAs(token, url).andExpect(status().isOk()).andExpect(jsonPath("$.success").value(true));
        }
        for (String dataset : List.of("payments", "enrollments", "attendance", "leads")) {
            getAs(token, "/api/reports/export/" + dataset).andExpect(status().isOk());
        }
    }

    @Test
    void superAdminPlatformViewsRespond() throws Exception {
        String token = login(user("SUPER_ADMIN", null));
        for (String url : List.of("/api/organizations", "/api/users", "/api/courses", "/api/dashboard",
                "/api/dashboard/finance", "/api/dashboard/me", "/api/reports/overview", "/api/fees/summary")) {
            getAs(token, url).andExpect(status().isOk());
        }
    }

    @Test
    void roleDashboardsRespond() throws Exception {
        Organization organization = organization();
        User trainer = user("TRAINER", organization);
        Batch batch = batch(course(organization, "100.00"), trainer, 10);
        User student = user("STUDENT", organization);
        String adminToken = login(user("ADMIN", organization));
        postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId()), "/api/enrollments");

        getAs(login(trainer), "/api/dashboard/me")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.trainer.activeBatches").value(1))
                .andExpect(jsonPath("$.data.trainer.students").value(1));
        getAs(login(student), "/api/dashboard/me")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.student.activeEnrollments").value(1))
                .andExpect(jsonPath("$.data.student.outstandingFees").value(100.0));
        getAs(login(user("COUNSELOR", organization)), "/api/dashboard/me")
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.counselor").exists());
        getAs(login(user("ACCOUNTANT", organization)), "/api/dashboard/me")
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.accountant").exists());

        getAs(login(trainer), "/api/trainers/me").andExpect(status().isOk());
        getAs(login(trainer), "/api/batches").andExpect(jsonPath("$.data.totalElements").value(1));
    }

    @Test
    void openApiDocumentIsPublic() throws Exception {
        getAs(null, "/v3/api-docs").andExpect(status().isOk());
        getAs(null, "/actuator/health").andExpect(status().isOk());
    }
}
