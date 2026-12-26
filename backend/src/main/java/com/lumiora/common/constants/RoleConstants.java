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
    /** Assigns leads to counselors and follows their performance. */
    public static final String TEAM_LEADER = "TEAM_LEADER";
    /** Assigns batches to trainers and follows their performance (TQM). */
    public static final String TRAINER_QUALITY_MANAGER = "TRAINER_QUALITY_MANAGER";

    public static final List<String> ALL = List.of(
            SUPER_ADMIN, ADMIN, TRAINER, STUDENT, COUNSELOR, ACCOUNTANT,
            TEAM_LEADER, TRAINER_QUALITY_MANAGER);
}
