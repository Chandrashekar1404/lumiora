package com.lumiora.common.validation;

/**
 * Password rules shared by every endpoint that sets a password: 8-100
 * characters with at least one letter and one digit.
 */
public final class PasswordPolicy {

    public static final String REGEX = "^(?=.*[A-Za-z])(?=.*\\d).{8,100}$";

    public static final String MESSAGE =
            "Password must be 8-100 characters and contain at least one letter and one digit";

    private PasswordPolicy() {
    }
}
