package com.lumiora.integration;

import com.lumiora.batch.entity.Batch;
import com.lumiora.course.entity.Course;
import com.lumiora.entity.auth.User;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AdmissionsAndFinanceIntegrationTest extends IntegrationTestBase {

    private Organization organization;
    private Batch batch;
    private User trainer;
    private String adminToken;

    @BeforeEach
    void setUpOrganization() throws Exception {
        organization = organization();
        trainer = user("TRAINER", organization);
        Course course = course(organization, "10000.00");
        batch = batch(course, trainer, 1);
        adminToken = login(user("ADMIN", organization));
    }

    @Test
    void enrollmentCreatesFeeAccountAndRespectsCapacity() throws Exception {
        User first = user("STUDENT", organization);
        User second = user("STUDENT", organization);

        var enrolled = postAs(adminToken, json("studentId", first.getId(), "batchId", batch.getId(), "feeDiscount", 1000),
                "/api/enrollments")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("ENROLLED"))
                .andExpect(jsonPath("$.data.feeAccountId").isNumber());

        Integer feeId = read(enrolled, "$.data.feeAccountId");
        getAs(adminToken, "/api/fees/{id}", feeId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.payableAmount").value(9000.0))
                .andExpect(jsonPath("$.data.status").value("PENDING"));

        postAs(adminToken, json("studentId", first.getId(), "batchId", batch.getId()), "/api/enrollments")
                .andExpect(status().isConflict());
        postAs(adminToken, json("studentId", second.getId(), "batchId", batch.getId()), "/api/enrollments")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Batch capacity is full"));
    }

    @Test
    void reEnrollingAfterCancelChargesTheStudentAgain() throws Exception {
        User student = user("STUDENT", organization);
        var enrolled = postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId()), "/api/enrollments");
        Integer enrollmentId = read(enrolled, "$.data.id");
        Integer feeId = read(enrolled, "$.data.feeAccountId");
        String dueDate = LocalDate.now().plusDays(10).toString();

        deleteAs(adminToken, "/api/enrollments/{id}", enrollmentId).andExpect(status().isOk());
        getAs(adminToken, "/api/fees/{id}", feeId).andExpect(jsonPath("$.data.status").value("CANCELLED"));

        postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId(),
                "feeDiscount", 1000, "feeDueDate", dueDate), "/api/enrollments")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(enrollmentId))
                .andExpect(jsonPath("$.data.feeAccountId").value(feeId));

        getAs(adminToken, "/api/students/{id}/fees", student.getId())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].status").value("PENDING"))
                .andExpect(jsonPath("$.data[0].balanceAmount").value(9000.0))
                .andExpect(jsonPath("$.data[0].dueDate").value(dueDate));
    }

    @Test
    void reEnrollingWithoutAFeeLeavesTheCancelledAccountAlone() throws Exception {
        User student = user("STUDENT", organization);
        var enrolled = postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId()), "/api/enrollments");
        Integer feeId = read(enrolled, "$.data.feeAccountId");
        deleteAs(adminToken, "/api/enrollments/{id}", (Integer) read(enrolled, "$.data.id")).andExpect(status().isOk());

        postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId(), "createFeeAccount", false),
                "/api/enrollments").andExpect(status().isCreated());

        getAs(adminToken, "/api/fees/{id}", feeId).andExpect(jsonPath("$.data.status").value("CANCELLED"));
    }

    @Test
    void aCancelledFeeCanBeChargedAgain() throws Exception {
        var enrolled = postAs(adminToken, json("studentId", user("STUDENT", organization).getId(), "batchId", batch.getId()),
                "/api/enrollments");
        Integer enrollmentId = read(enrolled, "$.data.id");
        Integer feeId = read(enrolled, "$.data.feeAccountId");
        deleteAs(adminToken, "/api/fees/{id}", feeId).andExpect(status().isOk());

        postAs(adminToken, json("enrollmentId", enrollmentId, "totalAmount", 8000, "discountAmount", 500), "/api/fees")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(feeId))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.active").value(true))
                .andExpect(jsonPath("$.data.balanceAmount").value(7500.0));
    }

    @Test
    void aSecondFeeForAnEnrollmentIsStillRefused() throws Exception {
        var enrolled = postAs(adminToken, json("studentId", user("STUDENT", organization).getId(), "batchId", batch.getId()),
                "/api/enrollments");

        postAs(adminToken, json("enrollmentId", (Integer) read(enrolled, "$.data.id"), "totalAmount", 8000), "/api/fees")
                .andExpect(status().isConflict());
    }

    @Test
    void paymentsUpdateBalanceAndCannotOverpay() throws Exception {
        User student = user("STUDENT", organization);
        var enrolled = postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId()), "/api/enrollments");
        Integer feeId = read(enrolled, "$.data.feeAccountId");
        String accountantToken = login(user("ACCOUNTANT", organization));

        var payment = postAs(accountantToken, json("amount", 4000, "paymentDate", LocalDate.now().toString(),
                "paymentMethod", "UPI", "referenceNumber", "UPI-123"), "/api/fees/{id}/payments", feeId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.receiptNumber").isNotEmpty());
        Integer paymentId = read(payment, "$.data.id");

        getAs(accountantToken, "/api/fees/{id}", feeId)
                .andExpect(jsonPath("$.data.balanceAmount").value(6000.0))
                .andExpect(jsonPath("$.data.status").value("PARTIALLY_PAID"));

        postAs(accountantToken, json("amount", 7000, "paymentDate", LocalDate.now().toString(), "paymentMethod", "CASH"),
                "/api/fees/{id}/payments", feeId)
                .andExpect(status().isConflict());

        var receipt = getAs(accountantToken, "/api/payments/{id}/receipt", paymentId)
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/pdf"));
        byte[] pdf = receipt.andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(pdf, 0, 4)).isEqualTo("%PDF");

        // The student can download their own receipt...
        String studentToken = login(student);
        getAs(studentToken, "/api/payments/{id}/receipt", paymentId).andExpect(status().isOk());
        // ...but another student cannot.
        getAs(login(user("STUDENT", organization)), "/api/payments/{id}/receipt", paymentId)
                .andExpect(status().isNotFound());

        deleteAs(accountantToken, "/api/payments/{id}", paymentId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));
        getAs(accountantToken, "/api/fees/{id}", feeId)
                .andExpect(jsonPath("$.data.balanceAmount").value(10000.0))
                .andExpect(jsonPath("$.data.status").value("PENDING"));
        deleteAs(accountantToken, "/api/payments/{id}", paymentId).andExpect(status().isConflict());
    }

    @Test
    void studentsOnlySeeTheirOwnRecords() throws Exception {
        User student = user("STUDENT", organization);
        User classmate = user("STUDENT", organization);
        postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId()), "/api/enrollments");
        String token = login(student);

        getAs(token, "/api/students/me").andExpect(status().isOk());
        getAs(token, "/api/students/{id}/fees", student.getId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));
        getAs(token, "/api/students/{id}/fees", classmate.getId()).andExpect(status().isNotFound());
        getAs(token, "/api/students").andExpect(status().isForbidden());

        putAs(token, "{\"profile\":{\"city\":\"Hyderabad\",\"guardianName\":\"Parent\"}}", "/api/students/{id}", student.getId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.profile.city").value("Hyderabad"));
        putAs(token, "{\"basic\":{\"firstName\":\"Renamed\"}}", "/api/students/{id}", student.getId())
                .andExpect(status().isForbidden());
    }

    @Test
    void trainerMarksBulkAttendanceOnlyForOwnBatch() throws Exception {
        User student = user("STUDENT", organization);
        postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId()), "/api/enrollments");
        String trainerToken = login(trainer);
        String today = LocalDate.now().toString();
        String body = "{\"batchId\":" + batch.getId() + ",\"attendanceDate\":\"" + today
                + "\",\"records\":[{\"studentId\":" + student.getId() + ",\"status\":\"LATE\"}]}";

        postAs(trainerToken, body, "/api/attendance/bulk")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status").value("LATE"));

        getAs(trainerToken, "/api/attendance/batch/{id}/sheet?date=" + today, batch.getId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status").value("LATE"));

        getAs(trainerToken, "/api/attendance/summary?batchId=" + batch.getId())
                .andExpect(jsonPath("$.data.attendancePercentage").value(100.0));

        User otherTrainer = user("TRAINER", organization);
        postAs(login(otherTrainer), body, "/api/attendance/bulk").andExpect(status().isNotFound());

        String future = LocalDate.now().plusDays(1).toString();
        postAs(trainerToken, body.replace(today, future), "/api/attendance/bulk").andExpect(status().isBadRequest());
    }

    @Test
    void counselorConvertsOwnLeadIntoEnrolledStudentWithFees() throws Exception {
        User counselor = user("COUNSELOR", organization);
        String token = login(counselor);
        String email = "lead" + System.nanoTime() + "@test.lumiora";

        var lead = postAs(token, json("firstName", "Lead", "email", email, "phone", "9876501234", "source", "WEBSITE"),
                "/api/leads")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.counselorId").value(counselor.getId()));
        Integer leadId = read(lead, "$.data.id");

        postAs(token, json("batchId", batch.getId(), "password", "Student123"), "/api/leads/{id}/convert", leadId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.leadStatus").value("CONVERTED"))
                .andExpect(jsonPath("$.data.feePayable").value(10000.0));

        postAs(token, json("batchId", batch.getId(), "password", "Student123"), "/api/leads/{id}/convert", leadId)
                .andExpect(status().isConflict());

        postAs(null, json("email", email, "password", "Student123"), "/api/auth/login").andExpect(status().isOk());

        // Another counselor cannot see this lead.
        getAs(login(user("COUNSELOR", organization)), "/api/leads/{id}", leadId).andExpect(status().isNotFound());
    }

    @Test
    void timetableEntriesCarryTheBatchDates() throws Exception {
        postAs(adminToken, json("organizationId", organization.getId(), "batchId", batch.getId(),
                "dayOfWeek", "MONDAY", "startTime", "09:00", "endTime", "10:00"), "/api/timetable")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.batchStartDate").value(batch.getStartDate().toString()))
                .andExpect(jsonPath("$.data.batchEndDate").value(batch.getEndDate().toString()));
    }
}
