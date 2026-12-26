package com.lumiora.integration;

import com.jayway.jsonpath.JsonPath;

import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.batch.repository.BatchRepository;
import com.lumiora.course.entity.Course;
import com.lumiora.course.repository.CourseRepository;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.repository.LeadRepository;
import com.lumiora.organization.entity.Organization;
import com.lumiora.organization.repository.OrganizationRepository;
import com.lumiora.repository.RoleRepository;
import com.lumiora.repository.UserRepository;

import com.lumiora.timetable.entity.TimetableEntry;
import com.lumiora.timetable.repository.TimetableRepository;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicInteger;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Boots the full application against MySQL (Flyway + Hibernate validate)
 * and drives it through the real security filter chain. Each test runs in a
 * transaction that is rolled back afterwards.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
public abstract class IntegrationTestBase {

    protected static final String PASSWORD = "Password123";
    private static final AtomicInteger SEQUENCE = new AtomicInteger();

    @Autowired
    protected WebApplicationContext context;
    @Autowired
    protected UserRepository userRepository;
    @Autowired
    protected RoleRepository roleRepository;
    @Autowired
    protected OrganizationRepository organizationRepository;
    @Autowired
    protected CourseRepository courseRepository;
    @Autowired
    protected BatchRepository batchRepository;
    @Autowired
    protected LeadRepository leadRepository;
    @Autowired
    protected TimetableRepository timetableRepository;
    @Autowired
    protected PasswordEncoder passwordEncoder;

    protected MockMvc mvc;

    @BeforeEach
    void setUpMockMvc() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    // ------------------------------------------------------------------
    // Fixtures
    // ------------------------------------------------------------------

    protected static String unique(String prefix) {
        return prefix + System.nanoTime() + SEQUENCE.incrementAndGet();
    }

    /** Short unique code: prefix + base-36 sequence + random suffix (max ~12 chars). */
    protected static String code(String prefix) {
        return prefix + Integer.toString(SEQUENCE.incrementAndGet(), 36).toUpperCase()
                + Long.toString(ThreadLocalRandom.current().nextLong(60_466_176L), 36).toUpperCase();
    }

    protected Organization organization() {
        Organization organization = new Organization();
        organization.setName(unique("Org "));
        organization.setCode(code("ORG"));
        organization.setActive(true);
        return organizationRepository.save(organization);
    }

    protected User user(String role, Organization organization) {
        User user = new User();
        user.setFirstName(role.charAt(0) + role.substring(1).toLowerCase());
        user.setLastName("Tester");
        user.setEmail(unique(role.toLowerCase()) + "@test.lumiora");
        user.setPhone(String.valueOf(ThreadLocalRandom.current().nextLong(6_000_000_000L, 9_999_999_999L)));
        user.setPassword(passwordEncoder.encode(PASSWORD));
        user.setStatus(UserStatus.ACTIVE);
        user.setRole(roleRepository.findByName(role).orElseThrow());
        user.setOrganization(organization);
        return userRepository.save(user);
    }

    protected Course course(Organization organization, String fee) {
        Course course = new Course();
        course.setName("Java Full Stack");
        course.setCode(code("C"));
        course.setFee(new BigDecimal(fee));
        course.setActive(true);
        course.setOrganization(organization);
        return courseRepository.save(course);
    }

    protected Batch batch(Course course, User trainer, int capacity) {
        Batch batch = new Batch();
        batch.setName(unique("Batch "));
        batch.setCode(code("B"));
        batch.setStartDate(LocalDate.now().minusDays(10));
        batch.setEndDate(LocalDate.now().plusDays(80));
        batch.setStartTime(LocalTime.of(9, 0));
        batch.setEndTime(LocalTime.of(11, 0));
        batch.setCapacity(capacity);
        batch.setStatus(BatchStatus.ONGOING);
        batch.setActive(true);
        batch.setOrganization(course.getOrganization());
        batch.setCourse(course);
        batch.setTrainer(trainer);
        return batchRepository.save(batch);
    }

    protected Lead lead(Organization organization, User counselor) {
        Lead lead = new Lead();
        lead.setFirstName("Rahul");
        lead.setPhone(String.valueOf(ThreadLocalRandom.current().nextLong(6_000_000_000L, 9_999_999_999L)));
        lead.setSource(LeadSource.WEBSITE);
        lead.setOrganization(organization);
        lead.assignTo(counselor);
        return leadRepository.saveAndFlush(lead);
    }

    /** A class at the batch's own hours. */
    protected TimetableEntry timetableEntry(Batch batch, DayOfWeek day, boolean active) {
        TimetableEntry entry = new TimetableEntry();
        entry.setOrganization(batch.getOrganization());
        entry.setBatch(batch);
        entry.setDayOfWeek(day);
        entry.setStartTime(batch.getStartTime());
        entry.setEndTime(batch.getEndTime());
        entry.setActive(active);
        return timetableRepository.saveAndFlush(entry);
    }

    // ------------------------------------------------------------------
    // HTTP helpers
    // ------------------------------------------------------------------

    protected String login(User user) throws Exception {
        MvcResult result = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json("email", user.getEmail(), "password", PASSWORD)))
                .andExpect(status().isOk())
                .andReturn();
        return JsonPath.read(result.getResponse().getContentAsString(), "$.data.token");
    }

    protected ResultActions call(MockHttpServletRequestBuilder request, String token) throws Exception {
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        return mvc.perform(request);
    }

    protected ResultActions getAs(String token, String url, Object... vars) throws Exception {
        return call(get(url, vars), token);
    }

    protected ResultActions postAs(String token, String body, String url, Object... vars) throws Exception {
        return call(post(url, vars).contentType(MediaType.APPLICATION_JSON).content(body), token);
    }

    protected ResultActions putAs(String token, String body, String url, Object... vars) throws Exception {
        return call(put(url, vars).contentType(MediaType.APPLICATION_JSON).content(body), token);
    }

    protected ResultActions deleteAs(String token, String url, Object... vars) throws Exception {
        return call(delete(url, vars), token);
    }

    protected static <T> T read(ResultActions actions, String path) throws Exception {
        return JsonPath.read(actions.andReturn().getResponse().getContentAsString(), path);
    }

    /** Builds a flat JSON object from key/value pairs (strings quoted, numbers/booleans/null raw). */
    protected static String json(Object... keyValues) {
        StringBuilder out = new StringBuilder("{");
        for (int i = 0; i < keyValues.length; i += 2) {
            if (i > 0) {
                out.append(',');
            }
            out.append('"').append(keyValues[i]).append("\":");
            Object value = keyValues[i + 1];
            if (value == null || value instanceof Number || value instanceof Boolean) {
                out.append(value);
            } else {
                out.append('"').append(value.toString().replace("\"", "\\\"")).append('"');
            }
        }
        return out.append('}').toString();
    }
}
