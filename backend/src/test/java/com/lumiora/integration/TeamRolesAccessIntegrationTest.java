package com.lumiora.integration;

import com.lumiora.batch.entity.Batch;
import com.lumiora.course.entity.Course;
import com.lumiora.entity.auth.User;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.repository.LeadRepository;
import com.lumiora.organization.entity.Organization;
import com.lumiora.timetable.entity.TimetableEntry;
import com.lumiora.timetable.repository.TimetableRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** What a team leader and a trainer quality manager (TQM) may reach, and what stays closed to them. */
class TeamRolesAccessIntegrationTest extends IntegrationTestBase {

    private static final String TEAM_LEADER = "TEAM_LEADER";
    private static final String TQM = "TRAINER_QUALITY_MANAGER";

    /** Closed to both roles. */
    private static final List<String> CLOSED = List.of(
            "GET /api/users", "POST /api/users", "PUT /api/users/1", "GET /api/organizations", "GET /api/audit-logs",
            "GET /api/fees", "POST /api/fees", "GET /api/payments", "POST /api/payments", "GET /api/payments/1/receipt",
            "GET /api/online-payments", "GET /api/reports/overview", "GET /api/reports/leads",
            "GET /api/reports/export/payments", "GET /api/dashboard", "GET /api/dashboard/finance",
            "GET /api/students", "GET /api/accountants", "GET /api/enrollments", "POST /api/enrollments",
            "GET /api/attendance", "POST /api/attendance/bulk",
            "GET /api/exams", "POST /api/exams", "GET /api/results/me", "PUT /api/results/1",
            "GET /api/assignments", "POST /api/assignments", "GET /api/assignment-submissions/me",
            "GET /api/materials", "POST /api/materials", "GET /api/documents", "POST /api/documents",
            "GET /api/certificates", "POST /api/certificates", "POST /api/courses", "PUT /api/courses/1",
            "POST /api/batches", "PUT /api/batches/1", "POST /api/timetable", "PUT /api/timetable/1",
            "POST /api/notifications/broadcast");

    @Autowired
    private LeadRepository leadRepository;
    @Autowired
    private TimetableRepository timetableRepository;

    private Organization organization;

    @BeforeEach
    void setUpOrganization() {
        organization = organization();
    }

    @ParameterizedTest
    @ValueSource(strings = {TEAM_LEADER, TQM})
    void anAdminCanCreateBothRolesAndTheySeeTheirDashboard(String role) throws Exception {
        String email = unique("lead") + "@test.lumiora";
        postAs(login(user("ADMIN", organization)), json("firstName", "Asha", "email", email, "phone", "9123400000",
                "password", PASSWORD, "role", role), "/api/users")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.role").value(role));

        getAs(login(userRepository.findByEmail(email).orElseThrow()), "/api/dashboard/me")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value(role));
    }

    @Test
    void aTeamLeaderSeesEveryLeadOfTheInstituteAndNoOther() throws Exception {
        Lead assigned = lead(organization, user("COUNSELOR", organization));
        Lead free = lead(organization, null);
        Lead foreign = lead(organization(), null);
        String token = login(user(TEAM_LEADER, organization));

        List<Integer> ids = read(getAs(token, "/api/leads").andExpect(status().isOk()), "$.data.content[*].id");

        assertThat(ids).containsExactlyInAnyOrder(assigned.getId().intValue(), free.getId().intValue());
        getAs(token, "/api/leads/{id}", foreign.getId()).andExpect(status().isNotFound());
        getAs(token, "/api/leads/stats").andExpect(jsonPath("$.data.totalLeads").value(2));
    }

    @Test
    void aTeamLeaderCanAddAndEditLeadsButNotRemoveOrConvertThem() throws Exception {
        Lead lead = lead(organization, null);
        String token = login(user(TEAM_LEADER, organization));

        postAs(token, json("firstName", "Meena", "phone", "9123400001", "source", "WEBSITE"), "/api/leads")
                .andExpect(status().isCreated());
        putAs(token, json("notes", "Call after six"), "/api/leads/{id}", lead.getId()).andExpect(status().isOk());

        deleteAs(token, "/api/leads/{id}", lead.getId()).andExpect(status().isForbidden());
        postAs(token, "{}", "/api/leads/{id}/convert", lead.getId()).andExpect(status().isForbidden());
    }

    @Test
    void aTqmSeesEveryBatchAndClassButCannotEditThem() throws Exception {
        Batch batch = batch(course(organization, "1000"), user("TRAINER", organization), 10);
        TimetableEntry shown = timetableEntry(batch, true);
        timetableEntry(batch, false);
        timetableEntry(batch(course(organization(), "1000"), null, 10), true);
        String token = login(user(TQM, organization));

        getAs(token, "/api/batches").andExpect(jsonPath("$.data.content[*].id").value(batch.getId().intValue()));
        for (String url : List.of("/api/timetable", "/api/timetable/batch/" + batch.getId(),
                "/api/timetable/trainer/" + batch.getTrainer().getId())) {
            List<Integer> ids = read(getAs(token, url).andExpect(status().isOk()), "$.data[*].id");
            assertThat(ids).as(url).containsExactly(shown.getId().intValue());
        }

        putAs(token, json("name", "Mine"), "/api/batches/{id}", batch.getId()).andExpect(status().isForbidden());
        postAs(token, "{}", "/api/batches").andExpect(status().isForbidden());
        deleteAs(token, "/api/timetable/{id}", shown.getId()).andExpect(status().isForbidden());
    }

    @Test
    void leadersCanListTheirPeopleButNotChangeThem() throws Exception {
        User counselor = user("COUNSELOR", organization);
        User trainer = user("TRAINER", organization);
        String leader = login(user(TEAM_LEADER, organization));
        String tqm = login(user(TQM, organization));

        getAs(leader, "/api/counselors").andExpect(jsonPath("$.data.content[*].id").value(counselor.getId().intValue()));
        getAs(tqm, "/api/trainers").andExpect(jsonPath("$.data.content[*].id").value(trainer.getId().intValue()));

        putAs(leader, json("firstName", "Changed"), "/api/counselors/{id}", counselor.getId())
                .andExpect(status().isForbidden());
        putAs(tqm, "{\"basic\":{\"firstName\":\"Changed\"}}", "/api/trainers/{id}", trainer.getId())
                .andExpect(status().isForbidden());
        getAs(leader, "/api/trainers").andExpect(status().isForbidden());
        getAs(tqm, "/api/counselors").andExpect(status().isForbidden());
    }

    @ParameterizedTest
    @ValueSource(strings = {TEAM_LEADER, TQM})
    void everythingElseIsRefused(String role) throws Exception {
        String token = login(user(role, organization));
        for (String endpoint : CLOSED) {
            String[] parts = endpoint.split(" ");
            int status = call(request(HttpMethod.valueOf(parts[0]), parts[1])
                    .contentType(MediaType.APPLICATION_JSON).content("{}"), token).andReturn().getResponse().getStatus();
            assertThat(status).as(endpoint).isEqualTo(403);
        }
    }

    @Test
    void theTwoRolesStayOutOfEachOthersWork() throws Exception {
        getAs(login(user(TEAM_LEADER, organization)), "/api/timetable").andExpect(status().isForbidden());
        getAs(login(user(TQM, organization)), "/api/leads").andExpect(status().isForbidden());
    }

    @Test
    void anAdminCanAnnounceToThem() throws Exception {
        user(TEAM_LEADER, organization);

        postAs(login(user("ADMIN", organization)), json("organizationId", organization.getId(), "targetRole", TEAM_LEADER,
                "title", "Hello", "message", "Welcome", "type", "ANNOUNCEMENT"), "/api/notifications/broadcast")
                .andExpect(status().is2xxSuccessful());
    }

    private Lead lead(Organization organization, User counselor) {
        Lead lead = new Lead();
        lead.setFirstName("Rahul");
        lead.setPhone(String.valueOf(ThreadLocalRandom.current().nextLong(6_000_000_000L, 9_999_999_999L)));
        lead.setSource(LeadSource.WEBSITE);
        lead.setOrganization(organization);
        lead.setCounselor(counselor);
        return leadRepository.saveAndFlush(lead);
    }

    private TimetableEntry timetableEntry(Batch batch, boolean active) {
        TimetableEntry entry = new TimetableEntry();
        entry.setOrganization(batch.getOrganization());
        entry.setBatch(batch);
        entry.setDayOfWeek(DayOfWeek.MONDAY);
        entry.setStartTime(LocalTime.of(9, 0));
        entry.setEndTime(LocalTime.of(10, 0));
        entry.setActive(active);
        return timetableRepository.saveAndFlush(entry);
    }
}
