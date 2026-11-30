-- =====================================================================
-- Backend hardening: timestamps, auth/session tables, profiles, payment
-- metadata, online payments, new enum values and supporting indexes.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Created/updated timestamps on every table
-- ---------------------------------------------------------------------
ALTER TABLE organizations ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE roles ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE users ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE courses ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE batches ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE enrollments ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE attendance ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE fee_accounts ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE payments ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE leads ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE exams ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE exam_results ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE assignments ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE assignment_submissions ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE certificates ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE documents ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE course_materials ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE timetable_entries ADD COLUMN created_at DATETIME(6) NULL, ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE audit_logs ADD COLUMN updated_at DATETIME(6) NULL;
ALTER TABLE notifications ADD COLUMN updated_at DATETIME(6) NULL;

-- ---------------------------------------------------------------------
-- Users: login lockout and session invalidation
-- ---------------------------------------------------------------------
ALTER TABLE users
    ADD COLUMN failed_login_attempts INT NULL,
    ADD COLUMN locked_until DATETIME(6) NULL,
    ADD COLUMN password_changed_at DATETIME(6) NULL,
    ADD COLUMN last_login_at DATETIME(6) NULL;

UPDATE users SET failed_login_attempts = 0 WHERE failed_login_attempts IS NULL;

CREATE TABLE refresh_tokens (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    created_at DATETIME(6),
    updated_at DATETIME(6),
    token_hash VARCHAR(64)  NOT NULL,
    user_id    BIGINT       NOT NULL,
    expires_at DATETIME(6)  NOT NULL,
    revoked_at DATETIME(6),
    user_agent VARCHAR(255),
    PRIMARY KEY (id),
    CONSTRAINT uk_refresh_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES users (id),
    INDEX idx_refresh_token_user (user_id),
    INDEX idx_refresh_token_expires (expires_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE password_reset_tokens (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    created_at DATETIME(6),
    updated_at DATETIME(6),
    token_hash VARCHAR(64) NOT NULL,
    user_id    BIGINT      NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    used_at    DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT uk_password_reset_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_password_reset_tokens_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- ---------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------
CREATE TABLE student_profiles (
    id                    BIGINT NOT NULL AUTO_INCREMENT,
    created_at            DATETIME(6),
    updated_at            DATETIME(6),
    user_id               BIGINT NOT NULL,
    admission_number      VARCHAR(50),
    date_of_birth         DATE,
    gender                ENUM ('MALE','FEMALE','OTHER','PREFER_NOT_TO_SAY'),
    address               VARCHAR(255),
    city                  VARCHAR(100),
    state                 VARCHAR(100),
    postal_code           VARCHAR(20),
    country               VARCHAR(100),
    guardian_name         VARCHAR(100),
    guardian_phone        VARCHAR(15),
    guardian_email        VARCHAR(100),
    guardian_relation     VARCHAR(50),
    highest_qualification VARCHAR(150),
    institution           VARCHAR(150),
    notes                 VARCHAR(1000),
    PRIMARY KEY (id),
    CONSTRAINT uk_student_profiles_user UNIQUE (user_id),
    CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE trainer_profiles (
    id               BIGINT NOT NULL AUTO_INCREMENT,
    created_at       DATETIME(6),
    updated_at       DATETIME(6),
    user_id          BIGINT NOT NULL,
    specialization   VARCHAR(150),
    qualification    VARCHAR(150),
    experience_years INT,
    joining_date     DATE,
    bio              VARCHAR(1000),
    PRIMARY KEY (id),
    CONSTRAINT uk_trainer_profiles_user UNIQUE (user_id),
    CONSTRAINT fk_trainer_profiles_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- ---------------------------------------------------------------------
-- Courses: money as DECIMAL, unique code per organization
-- ---------------------------------------------------------------------
ALTER TABLE courses MODIFY COLUMN fee DECIMAL(12, 2) NULL;
ALTER TABLE courses ADD CONSTRAINT uk_course_org_code UNIQUE (organization_id, code);

-- ---------------------------------------------------------------------
-- Attendance: who marked it
-- ---------------------------------------------------------------------
ALTER TABLE attendance
    ADD COLUMN marked_by_id BIGINT NULL,
    ADD CONSTRAINT fk_attendance_marked_by FOREIGN KEY (marked_by_id) REFERENCES users (id),
    ADD INDEX idx_attendance_batch_date (batch_id, attendance_date);

-- ---------------------------------------------------------------------
-- Fees and payments
-- ---------------------------------------------------------------------
ALTER TABLE fee_accounts
    ADD COLUMN last_reminder_on DATE NULL,
    ADD INDEX idx_fee_accounts_due (active, due_date);

ALTER TABLE payments
    MODIFY COLUMN payment_method ENUM ('CASH','UPI','CARD','BANK_TRANSFER','CHEQUE','ONLINE','OTHER') NOT NULL,
    ADD COLUMN receipt_number VARCHAR(40) NULL,
    ADD COLUMN recorded_by_id BIGINT NULL,
    ADD COLUMN cancelled_at DATETIME(6) NULL,
    ADD COLUMN cancellation_reason VARCHAR(500) NULL,
    ADD COLUMN gateway_order_id VARCHAR(100) NULL,
    ADD COLUMN gateway_payment_id VARCHAR(100) NULL,
    ADD CONSTRAINT fk_payments_recorded_by FOREIGN KEY (recorded_by_id) REFERENCES users (id),
    ADD INDEX idx_payments_org_date (organization_id, payment_date);

UPDATE payments
SET receipt_number = CONCAT('RCPT-', YEAR(payment_date), '-', LPAD(id, 6, '0'))
WHERE receipt_number IS NULL;

ALTER TABLE payments
    ADD CONSTRAINT uk_payments_receipt_number UNIQUE (receipt_number),
    ADD CONSTRAINT uk_payments_gateway_payment_id UNIQUE (gateway_payment_id);

CREATE TABLE online_payment_orders (
    id                 BIGINT         NOT NULL AUTO_INCREMENT,
    created_at         DATETIME(6),
    updated_at         DATETIME(6),
    gateway_order_id   VARCHAR(100)   NOT NULL,
    fee_account_id     BIGINT         NOT NULL,
    organization_id    BIGINT         NOT NULL,
    created_by_id      BIGINT,
    amount             DECIMAL(12, 2) NOT NULL,
    currency           VARCHAR(3)     NOT NULL,
    status             ENUM ('CREATED','PAID','FAILED') NOT NULL,
    gateway_payment_id VARCHAR(100),
    payment_id         BIGINT,
    failure_reason     VARCHAR(500),
    PRIMARY KEY (id),
    CONSTRAINT uk_online_orders_gateway_order UNIQUE (gateway_order_id),
    CONSTRAINT fk_online_orders_fee_account FOREIGN KEY (fee_account_id) REFERENCES fee_accounts (id),
    CONSTRAINT fk_online_orders_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_online_orders_created_by FOREIGN KEY (created_by_id) REFERENCES users (id),
    CONSTRAINT fk_online_orders_payment FOREIGN KEY (payment_id) REFERENCES payments (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

-- ---------------------------------------------------------------------
-- Leads: conversion and loss details
-- ---------------------------------------------------------------------
ALTER TABLE leads
    ADD COLUMN converted_student_id BIGINT NULL,
    ADD COLUMN converted_at DATETIME(6) NULL,
    ADD COLUMN lost_reason VARCHAR(500) NULL,
    ADD CONSTRAINT fk_leads_converted_student FOREIGN KEY (converted_student_id) REFERENCES users (id),
    ADD INDEX idx_leads_org_status (organization_id, status),
    ADD INDEX idx_leads_follow_up (follow_up_date);

-- ---------------------------------------------------------------------
-- New enum values
-- ---------------------------------------------------------------------
ALTER TABLE audit_logs MODIFY COLUMN action ENUM (
    'CREATE','UPDATE','DELETE','LOGIN','LOGOUT','VIEW','DOWNLOAD','UPLOAD','PAYMENT','STATUS_CHANGE','EXPORT',
    'LOGIN_FAILED','PASSWORD_CHANGE','PASSWORD_RESET','CONVERT') NOT NULL;

ALTER TABLE notifications MODIFY COLUMN type ENUM (
    'GENERAL','ANNOUNCEMENT','BATCH','ATTENDANCE','FEE','PAYMENT','LEAD','SYSTEM',
    'ENROLLMENT','EXAM','ASSIGNMENT','CERTIFICATE') NOT NULL;

-- ---------------------------------------------------------------------
-- Supporting indexes for common filters
-- ---------------------------------------------------------------------
ALTER TABLE enrollments ADD INDEX idx_enrollments_batch_status (batch_id, status);
ALTER TABLE notifications ADD INDEX idx_notifications_recipient_read (recipient_id, is_read, active);
