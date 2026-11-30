package com.lumiora.startup;

import com.lumiora.common.constants.RoleConstants;
import com.lumiora.entity.auth.Role;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.organization.entity.Organization;
import com.lumiora.organization.repository.OrganizationRepository;
import com.lumiora.service.RoleService;
import com.lumiora.service.UserService;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Development only: creates a demo organization and a demo student so the
 * student-facing endpoints can be tried immediately. Enabled by
 * {@code lumiora.bootstrap.student.enabled=true} (set in the dev profile).
 */
@Component
@Order(3)
@ConditionalOnProperty(name = "lumiora.bootstrap.student.enabled", havingValue = "true")
public class StudentDataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(StudentDataInitializer.class);
    private static final String DEMO_ORG_CODE = "DEMO";

    private final UserService userService;
    private final RoleService roleService;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;
    private final String firstName;
    private final String lastName;
    private final String phone;

    public StudentDataInitializer(
            UserService userService,
            RoleService roleService,
            OrganizationRepository organizationRepository,
            PasswordEncoder passwordEncoder,
            @Value("${lumiora.bootstrap.student.email}") String email,
            @Value("${lumiora.bootstrap.student.password}") String password,
            @Value("${lumiora.bootstrap.student.first-name:Test}") String firstName,
            @Value("${lumiora.bootstrap.student.last-name:Student}") String lastName,
            @Value("${lumiora.bootstrap.student.phone:8888888888}") String phone) {

        this.userService = userService;
        this.roleService = roleService;
        this.organizationRepository = organizationRepository;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.password = password;
        this.firstName = firstName;
        this.lastName = lastName;
        this.phone = phone;
    }

    @Override
    public void run(String... args) {
        if (userService.existsByEmail(email)) {
            return;
        }

        Organization organization = organizationRepository.findByCode(DEMO_ORG_CODE)
                .orElseGet(() -> {
                    Organization demo = new Organization();
                    demo.setName("Lumiora Demo Institute");
                    demo.setCode(DEMO_ORG_CODE);
                    demo.setEmail("demo@lumiora.local");
                    demo.setActive(true);
                    return organizationRepository.save(demo);
                });

        Role role = roleService.findByName(RoleConstants.STUDENT)
                .orElseThrow(() -> new IllegalStateException("STUDENT role is missing"));

        User student = new User();
        student.setEmail(email);
        student.setPhone(phone);
        student.setPassword(passwordEncoder.encode(password));
        student.setFirstName(firstName);
        student.setLastName(lastName);
        student.setStatus(UserStatus.ACTIVE);
        student.setRole(role);
        student.setOrganization(organization);
        userService.save(student);

        log.info("Created demo student {} in organization {}", email, organization.getName());
    }
}
