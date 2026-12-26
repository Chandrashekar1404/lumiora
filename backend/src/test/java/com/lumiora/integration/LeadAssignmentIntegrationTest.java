package com.lumiora.integration;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.repository.AuditLogRepository;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.notification.entity.Notification;
import com.lumiora.notification.repository.NotificationRepository;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class LeadAssignmentIntegrationTest extends IntegrationTestBase {

    @Autowired
    private NotificationRepository notificationRepository;
    @Autowired
    private AuditLogRepository auditLogRepository;

    private Organization organization;
    private User counselor;
    private String leader;

    @BeforeEach
    void setUpTeam() throws Exception {
        organization = organization();
        counselor = user("COUNSELOR", organization);
        leader = login(user("TEAM_LEADER", organization));
    }

    @Test
    void assignsManyAtOnceAndTellsTheCounselorOnce() throws Exception {
        Lead first = lead(organization, null);
        Lead second = lead(organization, null);

        assign(leader, counselor, first, second).andExpect(status().isOk()).andExpect(jsonPath("$.data").value(2));

        assertThat(List.of(first, second)).allSatisfy(lead -> {
            assertThat(lead.getCounselor()).isEqualTo(counselor);
            assertThat(lead.getAssignedAt()).isNotNull();
        });
        assertThat(notificationsOf(counselor)).singleElement()
                .satisfies(n -> assertThat(n.getTitle()).isEqualTo("2 new leads assigned"));
        assertThat(auditLogRepository.findAll()).filteredOn(entry -> "Lead".equals(entry.getEntityType())
                        && entry.getAction() == AuditAction.UPDATE && organization.getId().equals(entry.getOrganizationId()))
                .extracting(entry -> entry.getEntityId())
                .containsExactlyInAnyOrder(first.getId(), second.getId());
    }

    @Test
    void movesALeadToAnotherCounselorAndSkipsTheOnesAlreadyThere() throws Exception {
        Lead moved = lead(organization, user("COUNSELOR", organization));
        Lead already = lead(organization, counselor);

        assign(leader, counselor, moved, already).andExpect(jsonPath("$.data").value(1));

        assertThat(moved.getCounselor()).isEqualTo(counselor);
        assertThat(notificationsOf(counselor)).singleElement()
                .satisfies(n -> assertThat(n.getTitle()).startsWith("New lead assigned"));
    }

    @Test
    void withoutACounselorTheLeadsBecomeFree() throws Exception {
        Lead lead = lead(organization, counselor);

        assign(leader, null, lead).andExpect(jsonPath("$.data").value(1));

        assertThat(lead.getCounselor()).isNull();
        assertThat(lead.getAssignedAt()).isNull();
    }

    @Test
    void refusesClosedRemovedAndForeignLeadsAndChangesNone() throws Exception {
        Lead open = lead(organization, null);
        Lead converted = lead(organization, null);
        converted.changeStatus(LeadStatus.CONVERTED);
        Lead lost = lead(organization, null);
        lost.changeStatus(LeadStatus.LOST);
        Lead removed = lead(organization, null);
        removed.setActive(false);
        leadRepository.flush();

        assign(leader, counselor, open, converted).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Rahul is already converted. No leads were assigned."));
        assign(leader, counselor, open, lost).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Rahul is marked lost. No leads were assigned."));
        assign(leader, counselor, open, removed).andExpect(status().isNotFound());
        assign(leader, counselor, open, lead(organization(), null)).andExpect(status().isNotFound());

        assertThat(open.getCounselor()).isNull();
    }

    @Test
    void refusesAnyoneWhoIsNotAnActiveCounselorHere() throws Exception {
        Lead lead = lead(organization, null);
        User inactive = user("COUNSELOR", organization);
        inactive.setStatus(UserStatus.INACTIVE);
        userRepository.flush();

        assign(leader, inactive, lead).andExpect(status().isBadRequest());
        assign(leader, user("TRAINER", organization), lead).andExpect(status().isBadRequest());
        assign(leader, user("COUNSELOR", organization()), lead).andExpect(status().isNotFound());

        assertThat(lead.getCounselor()).isNull();
    }

    @Test
    void anAdminMayAssignButACounselorMayNot() throws Exception {
        Lead lead = lead(organization, null);

        assign(login(counselor), counselor, lead).andExpect(status().isForbidden());
        assign(login(user("ADMIN", organization)), counselor, lead).andExpect(status().isOk());
    }

    @Test
    void needsBetweenOneAndAHundredLeads() throws Exception {
        assign(leader, counselor).andExpect(status().isBadRequest());
        String tooMany = Stream.iterate(1, i -> i + 1).limit(101).map(String::valueOf).collect(Collectors.joining(","));
        putAs(leader, "{\"leadIds\":[" + tooMany + "],\"counselorId\":" + counselor.getId() + "}", "/api/leads/assignment")
                .andExpect(status().isBadRequest());
    }

    @Test
    void theDatesFollowTheEditForm() throws Exception {
        Lead lead = lead(organization, null);

        putAs(leader, json("counselorId", counselor.getId(), "status", "LOST", "lostReason", "Too far"), "/api/leads/{id}", lead.getId())
                .andExpect(status().isOk());
        assertThat(lead.getAssignedAt()).isNotNull();
        assertThat(lead.getLostAt()).isNotNull();

        putAs(leader, json("status", "CONTACTED"), "/api/leads/{id}", lead.getId()).andExpect(status().isOk());
        assertThat(lead.getLostAt()).isNull();
        assertThat(lead.getLostReason()).isNull();
    }

    @Test
    void openLeadsWithoutACounselorCanBeListed() throws Exception {
        lead(organization, counselor);
        lead(organization, null).changeStatus(LeadStatus.LOST);
        leadRepository.flush();
        Lead free = lead(organization, null);

        getAs(leader, "/api/leads?unassigned=true")
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].id").value(free.getId()));
    }

    private ResultActions assign(String token, User to, Lead... leads) throws Exception {
        String ids = Stream.of(leads).map(lead -> lead.getId().toString()).collect(Collectors.joining(","));
        return putAs(token, "{\"leadIds\":[" + ids + "],\"counselorId\":" + (to == null ? null : to.getId()) + "}",
                "/api/leads/assignment");
    }

    private List<Notification> notificationsOf(User user) {
        return notificationRepository.findAll().stream()
                .filter(notification -> user.getId().equals(notification.getRecipient().getId()))
                .toList();
    }
}
