package com.lumiora.common.constants;

import java.util.List;

public final class RoleConstants {

    private RoleConstants() {
    }

    public static final String SUPER_ADMIN = "SUPER_ADMIN";
    public static final String ADMIN = "ADMIN";
    public static final String TRAINER = "TRAINER";
    public static final String STUDENT = "STUDENT";
    public static final String COUNSELOR = "COUNSELOR";
    public static final String ACCOUNTANT = "ACCOUNTANT";

    public static final List<String> ALL = List.of(
            SUPER_ADMIN, ADMIN, TRAINER, STUDENT, COUNSELOR, ACCOUNTANT);
}
