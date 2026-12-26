package com.lumiora.integration;

import com.lumiora.activity.service.ActivityService;
import com.lumiora.assignment.entity.Assignment;
import com.lumiora.assignment.entity.AssignmentSubmission;
import com.lumiora.assignment.entity.SubmissionStatus;
import com.lumiora.attendance.entity.Attendance;
import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.course.entity.Course;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.exam.entity.Exam;
import com.lumiora.exam.entity.ExamResult;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.organization.entity.Organization;

import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PerformanceIntegrationTest extends IntegrationTestBase {

    private static final LocalDate TODAY = LocalDate.now();
    private static final LocalDate FROM = TODAY.minusDays(9);

    @Autowired
    private EntityManager entityManager;
    @Autowired
    private ActivityService activityService;

    private Organization organization;
    private String admin;

    @BeforeEach
    void setUpAdmin() throws Exception {
        organization = organization();
        admin = login(user("ADMIN", organization));
    }

    // ---------------- Counselors ----------------

    @Test
    void countsEachCounselorsLeadsAndActiveTime() throws Exception {
        User asha = counselor("Asha");
        User ravi = counselor("Ravi");
        lead(organization, asha).setFollowUpDate(TODAY.minusDays(1));
        lead(organization, asha).setFollowUpDate(TODAY);
        close(asha, LeadStatus.CONVERTED);
        close(asha, LeadStatus.CONVERTED);
        close(asha, LeadStatus.LOST);
        lead(organization, asha).setActive(false);
        lead(organization, ravi);
        activityService.recordMinute(asha.getId(), TODAY.atTime(10, 0));
        activityService.recordMinute(asha.getId(), TODAY.atTime(10, 1));
        activityService.recordMinute(asha.getId(), FROM.minusDays(1).atTime(10, 0));

        counselors(admin)
                .andExpect(jsonPath("$.data[*].name").value(contains("Asha Tester", "Ravi Tester")))
                .andExpect(jsonPath("$.data[0].openLeads").value(2))
                .andExpect(jsonPath("$.data[0].overdueFollowUps").value(1))
                .andExpect(jsonPath("$.data[0].received").value(5))
                .andExpect(jsonPath("$.data[0].converted").value(2))
                .andExpect(jsonPath("$.data[0].lost").value(1))
                .andExpect(jsonPath("$.data[0].conversionRate").value(66.67))
                .andExpect(jsonPath("$.data[0].activeMinutes").value(2))
                .andExpect(jsonPath("$.data[1].openLeads").value(1))
                .andExpect(jsonPath("$.data[1].received").value(1))
                .andExpect(jsonPath("$.data[1].activeMinutes").value(0));
    }

    @Test
    void theWholeLastDayCountsAndTheDayAfterDoesNot() throws Exception {
        User asha = counselor("Asha");
        setAssignedAt(lead(organization, asha), FROM.atStartOfDay());
        setAssignedAt(lead(organization, asha), TODAY.atTime(23, 59, 59));
        setAssignedAt(lead(organization, asha), TODAY.plusDays(1).atStartOfDay());
        setAssignedAt(lead(organization, asha), FROM.atStartOfDay().minusSeconds(1));

        counselors(admin).andExpect(jsonPath("$.data[0].received").value(2));
    }

    @Test
    void someoneWithoutWorkStillAppearsWithEmptyRates() throws Exception {
        counselor("Asha");
        user("TRAINER", organization);

        counselors(admin)
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].received").value(0))
                .andExpect(jsonPath("$.data[0].conversionRate").value(nullValue()));
        trainers(admin)
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].classesRecorded").value(0))
                .andExpect(jsonPath("$.data[0].attendancePercentage").value(nullValue()))
                .andExpect(jsonPath("$.data[0].averageResult").value(nullValue()));
    }

    @Test
    void inactivePeopleAppearOnlyWithWorkInThePeriod() throws Exception {
        User worked = counselor("Asha");
        lead(organization, worked);
        worked.setStatus(UserStatus.INACTIVE);
        counselor("Ravi").setStatus(UserStatus.INACTIVE);

        counselors(admin)
                .andExpect(jsonPath("$.data[*].name").value(contains("Asha Tester")))
                .andExpect(jsonPath("$.data[0].active").value(false));
    }

    // ---------------- Trainers ----------------

    @Test
    void countsEachTrainersClassesAttendanceAndResults() throws Exception {
        User asha = trainer("Asha");
        User ravi = trainer("Ravi");
        Course course = course(organization, "1000");
        Batch batch = batch(course, asha, 10);
        batch(course, asha, 10).setStatus(BatchStatus.CANCELLED);
        batch(course, asha, 10).setStartDate(TODAY.plusDays(1));
        User first = user("STUDENT", organization);
        User second = user("STUDENT", organization);
        enroll(batch, first);
        enroll(batch, second);
        // Ravi stood in for Asha on one day
        attendance(batch, first, TODAY, AttendanceStatus.PRESENT, asha);
        attendance(batch, second, TODAY, AttendanceStatus.ABSENT, asha);
        attendance(batch, first, TODAY.minusDays(1), AttendanceStatus.LATE, ravi);
        attendance(batch, second, TODAY.minusDays(1), AttendanceStatus.HALF_DAY, ravi);
        attendance(batch, first, FROM.minusDays(1), AttendanceStatus.ABSENT, asha);
        Exam exam = exam(batch);
        result(exam, first, "80");
        result(exam, second, "65.5");
        Assignment assignment = assignment(batch, asha);
        submission(assignment, first, SubmissionStatus.SUBMITTED);
        submission(assignment, second, SubmissionStatus.GRADED);

        trainers(admin)
                .andExpect(jsonPath("$.data[*].name").value(contains("Asha Tester", "Ravi Tester")))
                .andExpect(jsonPath("$.data[0].activeBatches").value(1))
                .andExpect(jsonPath("$.data[0].students").value(2))
                .andExpect(jsonPath("$.data[0].submissionsToGrade").value(1))
                .andExpect(jsonPath("$.data[0].classesRecorded").value(1))
                .andExpect(jsonPath("$.data[0].attendancePercentage").value(62.5))
                .andExpect(jsonPath("$.data[0].averageResult").value(72.75))
                .andExpect(jsonPath("$.data[1].activeBatches").value(0))
                .andExpect(jsonPath("$.data[1].classesRecorded").value(1))
                .andExpect(jsonPath("$.data[1].attendancePercentage").value(nullValue()));
    }

    @Test
    void theAdminDashboardCountsBatchesRunningToday() throws Exception {
        Course course = course(organization, "1000");
        batch(course, null, 10).setStatus(BatchStatus.UPCOMING); // started, but nobody changed its status
        batch(course, null, 10).setStatus(BatchStatus.COMPLETED);
        batch(course, null, 10).setEndDate(TODAY.minusDays(1));
        entityManager.flush();

        getAs(admin, "/api/dashboard/me").andExpect(jsonPath("$.data.admin.activeBatches").value(1));
    }

    // ---------------- Who sees what ----------------

    @Test
    void otherInstitutesNeverAppear() throws Exception {
        Organization other = organization();
        User theirs = user("COUNSELOR", other);
        lead(other, theirs);
        user("TRAINER", other);

        counselors(admin).andExpect(jsonPath("$.data", hasSize(0)));
        trainers(admin).andExpect(jsonPath("$.data", hasSize(0)));
        activity(admin, theirs).andExpect(status().isNotFound());
        counselors(login(user("SUPER_ADMIN", null)), "&organizationId=" + other.getId())
                .andExpect(jsonPath("$.data", hasSize(1)));
    }

    @Test
    void eachRoleSeesOnlyItsOwnPage() throws Exception {
        User counselor = counselor("Asha");
        String leader = login(user("TEAM_LEADER", organization));
        String tqm = login(user("TRAINER_QUALITY_MANAGER", organization));

        counselors(leader).andExpect(status().isOk());
        activity(leader, counselor).andExpect(status().isOk());
        trainers(leader).andExpect(status().isForbidden());
        trainers(tqm).andExpect(status().isOk());
        counselors(tqm).andExpect(status().isForbidden());
        activity(tqm, counselor).andExpect(status().isForbidden());
        for (String role : new String[] {"TRAINER", "STUDENT", "ACCOUNTANT", "COUNSELOR"}) {
            String token = login(user(role, organization));
            counselors(token).andExpect(status().isForbidden());
            trainers(token).andExpect(status().isForbidden());
        }
    }

    @Test
    void counselorsSeeOnlyTheirOwnActiveTime() throws Exception {
        User asha = counselor("Asha");
        activityService.recordMinute(asha.getId(), TODAY.atTime(10, 0));
        activityService.recordMinute(asha.getId(), TODAY.atTime(10, 1));
        String token = login(asha);

        activity(token, asha)
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].date").value(TODAY.toString()))
                .andExpect(jsonPath("$.data[0].minutes").value(2));
        activity(token, counselor("Ravi")).andExpect(status().isNotFound());
        activity(admin, user("TRAINER", organization)).andExpect(status().isNotFound());
    }

    @Test
    void refusesPeriodsThatAreTooLongOrBackwards() throws Exception {
        String url = "/api/performance/counselors?from={from}&to={to}";

        getAs(admin, url, TODAY.minusDays(365), TODAY).andExpect(status().isOk());
        getAs(admin, url, TODAY.minusDays(366), TODAY).andExpect(status().isBadRequest());
        getAs(admin, url, TODAY, TODAY.minusDays(1)).andExpect(status().isBadRequest());
        getAs(admin, "/api/performance/counselors").andExpect(status().isBadRequest());
    }

    // ---------------- Helpers ----------------

    private ResultActions counselors(String token) throws Exception {
        return counselors(token, "");
    }

    private ResultActions counselors(String token, String more) throws Exception {
        return performance(token, "/api/performance/counselors", more);
    }

    private ResultActions trainers(String token) throws Exception {
        return performance(token, "/api/performance/trainers", "");
    }

    private ResultActions activity(String token, User counselor) throws Exception {
        return performance(token, "/api/performance/counselors/" + counselor.getId() + "/activity", "");
    }

    private ResultActions performance(String token, String path, String more) throws Exception {
        entityManager.flush();
        return getAs(token, path + "?from=" + FROM + "&to=" + TODAY + more);
    }

    private User counselor(String firstName) {
        return named("COUNSELOR", firstName);
    }

    private User trainer(String firstName) {
        return named("TRAINER", firstName);
    }

    private User named(String role, String firstName) {
        User user = user(role, organization);
        user.setFirstName(firstName);
        return user;
    }

    private void close(User counselor, LeadStatus status) {
        Lead lead = lead(organization, counselor);
        lead.changeStatus(status);
        if (status == LeadStatus.CONVERTED) {
            lead.setConvertedAt(LocalDateTime.now());
        }
    }

    private void setAssignedAt(Lead lead, LocalDateTime moment) {
        entityManager.createQuery("UPDATE Lead l SET l.assignedAt = :moment WHERE l.id = :id")
                .setParameter("moment", moment).setParameter("id", lead.getId()).executeUpdate();
    }

    private void enroll(Batch batch, User student) {
        Enrollment enrollment = new Enrollment();
        enrollment.setEnrollmentDate(TODAY);
        enrollment.setOrganization(organization);
        enrollment.setBatch(batch);
        enrollment.setStudent(student);
        entityManager.persist(enrollment);
    }

    private void attendance(Batch batch, User student, LocalDate day, AttendanceStatus status, User markedBy) {
        Attendance attendance = new Attendance();
        attendance.setAttendanceDate(day);
        attendance.setStatus(status);
        attendance.setOrganization(organization);
        attendance.setBatch(batch);
        attendance.setStudent(student);
        attendance.setMarkedBy(markedBy);
        entityManager.persist(attendance);
    }

    private Exam exam(Batch batch) {
        Exam exam = new Exam();
        exam.setName("Test");
        exam.setExamDate(TODAY);
        exam.setMaxMarks(new BigDecimal("100"));
        exam.setOrganization(organization);
        exam.setBatch(batch);
        entityManager.persist(exam);
        return exam;
    }

    private void result(Exam exam, User student, String percentage) {
        ExamResult result = new ExamResult();
        result.setExam(exam);
        result.setStudent(student);
        result.setOrganization(organization);
        result.setMarks(new BigDecimal(percentage));
        result.setPercentage(new BigDecimal(percentage));
        result.setGrade("A");
        entityManager.persist(result);
    }

    private Assignment assignment(Batch batch, User trainer) {
        Assignment assignment = new Assignment();
        assignment.setTitle("Test");
        assignment.setDueDate(LocalDateTime.now().plusDays(1));
        assignment.setMaxMarks(new BigDecimal("10"));
        assignment.setOrganization(organization);
        assignment.setBatch(batch);
        assignment.setCreatedBy(trainer);
        entityManager.persist(assignment);
        return assignment;
    }

    private void submission(Assignment assignment, User student, SubmissionStatus status) {
        AssignmentSubmission submission = new AssignmentSubmission();
        submission.setAssignment(assignment);
        submission.setStudent(student);
        submission.setOrganization(organization);
        submission.setSubmittedAt(LocalDateTime.now());
        submission.setStatus(status);
        entityManager.persist(submission);
    }
}
