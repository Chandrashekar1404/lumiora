package com.lumiora.integration;

import com.lumiora.batch.entity.Batch;
import com.lumiora.entity.auth.User;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.lead.repository.LeadRepository;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDate;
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
    private Batch batch;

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

    @Test
    void feesAreFoundByFullNameAndEmail() throws Exception {
        User sharma = student("Rahul", "Sharma");
        fee(sharma);
        fee(student("Rahul", "Verma"));

        assertThat(studentNames("/api/fees", "hul sha")).containsExactly("Rahul Sharma");
        assertThat(studentNames("/api/fees", sharma.getEmail())).containsExactly("Rahul Sharma");
    }

    @Test
    void paymentsAreFoundByFullNameAndReceiptNumber() throws Exception {
        String receipt = payment(fee(student("Rahul", "Sharma")));
        payment(fee(student("Rahul", "Verma")));

        assertThat(studentNames("/api/payments", "Rahul Sharma")).containsExactly("Rahul Sharma");
        assertThat(studentNames("/api/payments", receipt.toLowerCase())).containsExactly("Rahul Sharma");
    }

    @Test
    void anAccountantOnlyFindsFeesOfTheirOrganization() throws Exception {
        fee(student("Rahul", "Sharma"));
        String outsider = login(user("ACCOUNTANT", organization()));

        assertThat(IntegrationTestBase.<List<String>>read(
                getAs(outsider, "/api/fees?search=Rahul").andExpect(status().isOk()), "$.data.content[*].studentName")).isEmpty();
    }

    @Test
    void blankSearchReturnsEverything() throws Exception {
        payment(fee(student("Rahul", "Sharma")));
        payment(fee(student("Rahul", "Verma")));

        assertThat(studentNames("/api/fees", " ")).hasSize(2);
        assertThat(studentNames("/api/payments", " ")).hasSize(2);
    }

    /** Enrolls the student, which sets the course fee. Returns the fee's id. */
    private Integer fee(User student) throws Exception {
        if (batch == null) {
            batch = batch(course(organization, "10000.00"), user("TRAINER", organization), 10);
        }
        return read(postAs(adminToken, json("studentId", student.getId(), "batchId", batch.getId()), "/api/enrollments")
                .andExpect(status().isCreated()), "$.data.feeAccountId");
    }

    /** Returns the receipt number. */
    private String payment(Integer feeId) throws Exception {
        return read(postAs(adminToken, json("amount", 100, "paymentDate", LocalDate.now().toString(), "paymentMethod", "CASH"),
                "/api/fees/{id}/payments", feeId).andExpect(status().isCreated()), "$.data.receiptNumber");
    }

    private List<String> studentNames(String url, String search) throws Exception {
        return read(getAs(adminToken, url + "?search={search}", search).andExpect(status().isOk()),
                "$.data.content[*].studentName");
    }

    private void assertFindsOnlySharma(String url) throws Exception {
        assertThat(lastNames(url, "Rahul Sharma")).containsExactly("Sharma");
        assertThat(lastNames(url, "hul sha")).containsExactly("Sharma");
    }

    private List<String> lastNames(String url, String search) throws Exception {
        return read(getAs(adminToken, url + "?search={search}", search).andExpect(status().isOk()),
                "$.data.content[*].lastName");
    }

    private User student(String firstName, String lastName) {
        User student = user("STUDENT", organization);
        student.setFirstName(firstName);
        student.setLastName(lastName);
        return userRepository.saveAndFlush(student);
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
