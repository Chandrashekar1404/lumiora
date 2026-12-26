package com.lumiora.integration;

import com.lumiora.entity.auth.User;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.lead.repository.LeadRepository;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** People are looked up by the name staff see on screen: first and last name together. */
class NameSearchIntegrationTest extends IntegrationTestBase {

    @Autowired
    private LeadRepository leadRepository;

    private Organization organization;
    private String adminToken;

    @BeforeEach
    void setUpOrganization() throws Exception {
        organization = organization();
        adminToken = login(user("ADMIN", organization));
    }

    @Test
    void leadsAreFoundByFullName() throws Exception {
        lead("Rahul", "Sharma");
        lead("Rahul", "Verma");

        assertFindsOnlySharma("/api/leads");
    }

    @Test
    void usersAreFoundByFullName() throws Exception {
        student("Rahul", "Sharma");
        student("Rahul", "Verma");

        assertFindsOnlySharma("/api/users");
    }

    @Test
    void studentsAreFoundByFullName() throws Exception {
        student("Rahul", "Sharma");
        student("Rahul", "Verma");

        assertFindsOnlySharma("/api/students");
    }

    @Test
    void aLeadWithoutALastNameIsStillFound() throws Exception {
        lead("Meena", null);

        assertThat(lastNames("/api/leads", "Meena")).hasSize(1);
    }

    private void assertFindsOnlySharma(String url) throws Exception {
        assertThat(lastNames(url, "Rahul Sharma")).containsExactly("Sharma");
        assertThat(lastNames(url, "hul sha")).containsExactly("Sharma");
    }

    private List<String> lastNames(String url, String search) throws Exception {
        return read(getAs(adminToken, url + "?search={search}", search).andExpect(status().isOk()),
                "$.data.content[*].lastName");
    }

    private void student(String firstName, String lastName) {
        User student = user("STUDENT", organization);
        student.setFirstName(firstName);
        student.setLastName(lastName);
        userRepository.saveAndFlush(student);
    }

    private void lead(String firstName, String lastName) {
        Lead lead = new Lead();
        lead.setFirstName(firstName);
        lead.setLastName(lastName);
        lead.setPhone(String.valueOf(ThreadLocalRandom.current().nextLong(6_000_000_000L, 9_999_999_999L)));
        lead.setSource(LeadSource.values()[0]);
        lead.setStatus(LeadStatus.NEW);
        lead.setActive(true);
        lead.setOrganization(organization);
        leadRepository.saveAndFlush(lead);
    }
}
