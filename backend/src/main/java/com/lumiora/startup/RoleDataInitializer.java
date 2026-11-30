package com.lumiora.startup;

import com.lumiora.common.constants.RoleConstants;
import com.lumiora.entity.auth.Role;
import com.lumiora.service.RoleService;

import lombok.RequiredArgsConstructor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Ensures the six standard roles exist. */
@Component
@Order(1)
@RequiredArgsConstructor
public class RoleDataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(RoleDataInitializer.class);

    private final RoleService roleService;

    @Override
    public void run(String... args) {
        for (String roleName : RoleConstants.ALL) {
            if (!roleService.existsByName(roleName)) {
                Role role = new Role();
                role.setName(roleName);
                role.setDescription(roleName + " Role");
                role.setActive(true);
                roleService.save(role);
                log.info("Created role {}", roleName);
            }
        }
    }
}
