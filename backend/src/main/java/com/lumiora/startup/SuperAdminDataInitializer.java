package com.lumiora.startup;

import com.lumiora.common.constants.RoleConstants;
import com.lumiora.entity.auth.Role;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.service.RoleService;
import com.lumiora.service.UserService;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates the first SUPER_ADMIN when none exists with the configured email.
 * The password must come from LUMIORA_BOOTSTRAP_ADMIN_PASSWORD; without it
 * the step is skipped.
 */
@Component
@Order(2)
public class SuperAdminDataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SuperAdminDataInitializer.class);

    private final UserService userService;
    private final RoleService roleService;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;
    private final String firstName;
    private final String lastName;
    private final String phone;

    public SuperAdminDataInitializer(
            UserService userService,
            RoleService roleService,
            PasswordEncoder passwordEncoder,
            @Value("${lumiora.bootstrap.admin.email}") String email,
            @Value("${lumiora.bootstrap.admin.password:}") String password,
            @Value("${lumiora.bootstrap.admin.first-name:Super}") String firstName,
            @Value("${lumiora.bootstrap.admin.last-name:Admin}") String lastName,
            @Value("${lumiora.bootstrap.admin.phone:9999999999}") String phone) {

        this.userService = userService;
        this.roleService = roleService;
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
        if (password == null || password.isBlank()) {
            log.warn("No SUPER_ADMIN exists for {} and LUMIORA_BOOTSTRAP_ADMIN_PASSWORD is not set; "
                    + "skipping bootstrap admin creation", email);
            return;
        }
        if (password.length() < 8) {
            throw new IllegalStateException("LUMIORA_BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters");
        }

        Role role = roleService.findByName(RoleConstants.SUPER_ADMIN)
                .orElseThrow(() -> new IllegalStateException("SUPER_ADMIN role is missing"));

        User admin = new User();
        admin.setEmail(email);
        admin.setPhone(phone);
        admin.setPassword(passwordEncoder.encode(password));
        admin.setFirstName(firstName);
        admin.setLastName(lastName);
        admin.setStatus(UserStatus.ACTIVE);
        admin.setRole(role);
        userService.save(admin);

        log.info("Created bootstrap SUPER_ADMIN {}", email);
    }
}
