-- =====================================================================
-- Lumiora baseline schema (as produced by the entity model on main before
-- Flyway was introduced). Existing databases that were created by
-- spring.jpa.hibernate.ddl-auto=update are baselined at version 1 and
-- skip this script; new databases run it first.
-- =====================================================================

CREATE TABLE organizations (
    id      BIGINT       NOT NULL AUTO_INCREMENT,
    name    VARCHAR(150) NOT NULL,
    code    VARCHAR(100),
    email   VARCHAR(255),
    phone   VARCHAR(20),
    address VARCHAR(255),
    active  BIT          NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_organizations_name UNIQUE (name),
    CONSTRAINT uk_organizations_code UNIQUE (code)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE roles (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(50)  NOT NULL,
    description VARCHAR(255),
    active      BIT          NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_roles_name UNIQUE (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE users (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    email           VARCHAR(100) NOT NULL,
    phone           VARCHAR(15)  NOT NULL,
    password        VARCHAR(255) NOT NULL,
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100),
    status          ENUM ('ACTIVE','INACTIVE','LOCKED') NOT NULL,
    role_id         BIGINT       NOT NULL,
    organization_id BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT uk_users_phone UNIQUE (phone),
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (id),
    CONSTRAINT fk_users_organization FOREIGN KEY (organization_id) REFERENCES organizations (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE courses (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    name            VARCHAR(150) NOT NULL,
    code            VARCHAR(50)  NOT NULL,
    description     VARCHAR(500),
    duration        VARCHAR(100),
    fee             FLOAT(53),
    active          BIT          NOT NULL,
    organization_id BIGINT       NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_courses_organization FOREIGN KEY (organization_id) REFERENCES organizations (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE batches (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    name            VARCHAR(150) NOT NULL,
    code            VARCHAR(50)  NOT NULL,
    description     VARCHAR(500),
    start_date      DATE         NOT NULL,
    end_date        DATE         NOT NULL,
    schedule        VARCHAR(100),
    start_time      TIME         NOT NULL,
    end_time        TIME         NOT NULL,
    capacity        INT          NOT NULL,
    status          ENUM ('CANCELLED','COMPLETED','ONGOING','UPCOMING') NOT NULL,
    active          BIT          NOT NULL,
    organization_id BIGINT       NOT NULL,
    course_id       BIGINT       NOT NULL,
    trainer_id      BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT fk_batches_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_batches_course FOREIGN KEY (course_id) REFERENCES courses (id),
    CONSTRAINT fk_batches_trainer FOREIGN KEY (trainer_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE enrollments (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    enrollment_date DATE         NOT NULL,
    status          ENUM ('CANCELLED','COMPLETED','DROPPED','ENROLLED') NOT NULL,
    notes           VARCHAR(500),
    organization_id BIGINT       NOT NULL,
    batch_id        BIGINT       NOT NULL,
    student_id      BIGINT       NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_enrollment_student_batch UNIQUE (student_id, batch_id),
    CONSTRAINT fk_enrollments_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_enrollments_batch FOREIGN KEY (batch_id) REFERENCES batches (id),
    CONSTRAINT fk_enrollments_student FOREIGN KEY (student_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE attendance (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    attendance_date DATE         NOT NULL,
    status          ENUM ('ABSENT','HALF_DAY','LATE','PRESENT') NOT NULL,
    remarks         VARCHAR(500),
    organization_id BIGINT       NOT NULL,
    batch_id        BIGINT       NOT NULL,
    student_id      BIGINT       NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_attendance_student_batch_date UNIQUE (student_id, batch_id, attendance_date),
    CONSTRAINT fk_attendance_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_attendance_batch FOREIGN KEY (batch_id) REFERENCES batches (id),
    CONSTRAINT fk_attendance_student FOREIGN KEY (student_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE fee_accounts (
    id              BIGINT         NOT NULL AUTO_INCREMENT,
    enrollment_id   BIGINT         NOT NULL,
    organization_id BIGINT         NOT NULL,
    total_amount    DECIMAL(12, 2) NOT NULL,
    discount_amount DECIMAL(12, 2) NOT NULL,
    payable_amount  DECIMAL(12, 2) NOT NULL,
    amount_paid     DECIMAL(12, 2) NOT NULL,
    balance_amount  DECIMAL(12, 2) NOT NULL,
    due_date        DATE,
    status          ENUM ('CANCELLED','PAID','PARTIALLY_PAID','PENDING') NOT NULL,
    active          BIT            NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_fee_account_enrollment UNIQUE (enrollment_id),
    CONSTRAINT fk_fee_accounts_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT fk_fee_accounts_organization FOREIGN KEY (organization_id) REFERENCES organizations (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE payments (
    id                 BIGINT         NOT NULL AUTO_INCREMENT,
    fee_account_id     BIGINT         NOT NULL,
    organization_id    BIGINT         NOT NULL,
    amount             DECIMAL(12, 2) NOT NULL,
    payment_date       DATE           NOT NULL,
    payment_method     ENUM ('BANK_TRANSFER','CARD','CASH','CHEQUE','OTHER','UPI') NOT NULL,
    reference_number   VARCHAR(100),
    installment_number INT,
    notes              VARCHAR(500),
    status             ENUM ('CANCELLED','SUCCESS') NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_payments_fee_account FOREIGN KEY (fee_account_id) REFERENCES fee_accounts (id),
    CONSTRAINT fk_payments_organization FOREIGN KEY (organization_id) REFERENCES organizations (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE leads (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100),
    email           VARCHAR(100),
    phone           VARCHAR(15)  NOT NULL,
    notes           VARCHAR(500),
    follow_up_date  DATE,
    status          ENUM ('CONTACTED','CONVERTED','FOLLOW_UP','INTERESTED','LOST','NEW') NOT NULL,
    source          ENUM ('ADVERTISEMENT','OTHER','PHONE','REFERRAL','SOCIAL_MEDIA','WALK_IN','WEBSITE') NOT NULL,
    active          BIT          NOT NULL,
    organization_id BIGINT       NOT NULL,
    course_id       BIGINT,
    counselor_id    BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT fk_leads_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_leads_course FOREIGN KEY (course_id) REFERENCES courses (id),
    CONSTRAINT fk_leads_counselor FOREIGN KEY (counselor_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE exams (
    id              BIGINT        NOT NULL AUTO_INCREMENT,
    name            VARCHAR(200)  NOT NULL,
    description     VARCHAR(1000),
    exam_date       DATE          NOT NULL,
    max_marks       DECIMAL(8, 2) NOT NULL,
    status          ENUM ('CANCELLED','COMPLETED','ONGOING','SCHEDULED') NOT NULL,
    active          BIT           NOT NULL,
    organization_id BIGINT        NOT NULL,
    batch_id        BIGINT        NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_exams_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_exams_batch FOREIGN KEY (batch_id) REFERENCES batches (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE exam_results (
    id              BIGINT        NOT NULL AUTO_INCREMENT,
    exam_id         BIGINT        NOT NULL,
    student_id      BIGINT        NOT NULL,
    organization_id BIGINT        NOT NULL,
    marks           DECIMAL(8, 2) NOT NULL,
    percentage      DECIMAL(6, 2) NOT NULL,
    grade           VARCHAR(5)    NOT NULL,
    remarks         VARCHAR(500),
    active          BIT           NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_exam_result_exam_student UNIQUE (exam_id, student_id),
    CONSTRAINT fk_exam_results_exam FOREIGN KEY (exam_id) REFERENCES exams (id),
    CONSTRAINT fk_exam_results_student FOREIGN KEY (student_id) REFERENCES users (id),
    CONSTRAINT fk_exam_results_organization FOREIGN KEY (organization_id) REFERENCES organizations (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE assignments (
    id              BIGINT        NOT NULL AUTO_INCREMENT,
    title           VARCHAR(200)  NOT NULL,
    description     VARCHAR(4000),
    due_date        DATETIME(6)   NOT NULL,
    max_marks       DECIMAL(8, 2) NOT NULL,
    resource_url    VARCHAR(1000),
    status          ENUM ('CLOSED','OPEN') NOT NULL,
    active          BIT           NOT NULL,
    organization_id BIGINT        NOT NULL,
    batch_id        BIGINT        NOT NULL,
    created_by_id   BIGINT        NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_assignments_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_assignments_batch FOREIGN KEY (batch_id) REFERENCES batches (id),
    CONSTRAINT fk_assignments_created_by FOREIGN KEY (created_by_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE assignment_submissions (
    id              BIGINT        NOT NULL AUTO_INCREMENT,
    assignment_id   BIGINT        NOT NULL,
    student_id      BIGINT        NOT NULL,
    organization_id BIGINT        NOT NULL,
    submission_text VARCHAR(5000),
    file_url        VARCHAR(1000),
    submitted_at    DATETIME(6)   NOT NULL,
    status          ENUM ('GRADED','LATE','SUBMITTED') NOT NULL,
    marks_awarded   DECIMAL(8, 2),
    feedback        VARCHAR(2000),
    graded_at       DATETIME(6),
    graded_by_id    BIGINT,
    active          BIT           NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_assignment_submission_student UNIQUE (assignment_id, student_id),
    CONSTRAINT fk_submissions_assignment FOREIGN KEY (assignment_id) REFERENCES assignments (id),
    CONSTRAINT fk_submissions_student FOREIGN KEY (student_id) REFERENCES users (id),
    CONSTRAINT fk_submissions_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_submissions_graded_by FOREIGN KEY (graded_by_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE certificates (
    id                 BIGINT       NOT NULL AUTO_INCREMENT,
    certificate_number VARCHAR(100) NOT NULL,
    issue_date         DATE         NOT NULL,
    achievement        VARCHAR(500),
    remarks            VARCHAR(1000),
    status             ENUM ('ISSUED','REVOKED') NOT NULL,
    active             BIT          NOT NULL,
    enrollment_id      BIGINT       NOT NULL,
    student_id         BIGINT       NOT NULL,
    course_id          BIGINT       NOT NULL,
    batch_id           BIGINT       NOT NULL,
    organization_id    BIGINT       NOT NULL,
    issued_by_id       BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT uk_certificate_number UNIQUE (certificate_number),
    CONSTRAINT uk_certificate_enrollment UNIQUE (enrollment_id),
    CONSTRAINT fk_certificates_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id),
    CONSTRAINT fk_certificates_student FOREIGN KEY (student_id) REFERENCES users (id),
    CONSTRAINT fk_certificates_course FOREIGN KEY (course_id) REFERENCES courses (id),
    CONSTRAINT fk_certificates_batch FOREIGN KEY (batch_id) REFERENCES batches (id),
    CONSTRAINT fk_certificates_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_certificates_issued_by FOREIGN KEY (issued_by_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE documents (
    id                BIGINT       NOT NULL AUTO_INCREMENT,
    title             VARCHAR(150) NOT NULL,
    description       VARCHAR(1000),
    category          ENUM ('ACADEMIC_RECORD','ADMISSION_FORM','CERTIFICATE','ID_PROOF','OTHER','PROFILE_PHOTO') NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    content_type      VARCHAR(100) NOT NULL,
    size_bytes        BIGINT       NOT NULL,
    storage_key       VARCHAR(100) NOT NULL,
    active            BIT          NOT NULL,
    organization_id   BIGINT       NOT NULL,
    owner_user_id     BIGINT,
    uploaded_by_id    BIGINT       NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_document_storage_key UNIQUE (storage_key),
    CONSTRAINT fk_documents_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_documents_owner FOREIGN KEY (owner_user_id) REFERENCES users (id),
    CONSTRAINT fk_documents_uploaded_by FOREIGN KEY (uploaded_by_id) REFERENCES users (id),
    INDEX idx_document_org_active (organization_id, active),
    INDEX idx_document_owner_active (owner_user_id, active)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE course_materials (
    id              BIGINT        NOT NULL AUTO_INCREMENT,
    title           VARCHAR(150)  NOT NULL,
    description     VARCHAR(2000),
    type            ENUM ('DOCUMENT','LINK','OTHER','PDF','PRESENTATION','VIDEO') NOT NULL,
    resource_url    VARCHAR(2048) NOT NULL,
    active          BIT           NOT NULL,
    organization_id BIGINT        NOT NULL,
    course_id       BIGINT,
    batch_id        BIGINT,
    created_by_id   BIGINT        NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_materials_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_materials_course FOREIGN KEY (course_id) REFERENCES courses (id),
    CONSTRAINT fk_materials_batch FOREIGN KEY (batch_id) REFERENCES batches (id),
    CONSTRAINT fk_materials_created_by FOREIGN KEY (created_by_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE notifications (
    id              BIGINT        NOT NULL AUTO_INCREMENT,
    title           VARCHAR(200)  NOT NULL,
    message         VARCHAR(2000) NOT NULL,
    type            ENUM ('ANNOUNCEMENT','ATTENDANCE','BATCH','FEE','GENERAL','LEAD','PAYMENT','SYSTEM') NOT NULL,
    is_read         BIT           NOT NULL,
    read_at         DATETIME(6),
    active          BIT           NOT NULL,
    created_at      DATETIME(6)   NOT NULL,
    organization_id BIGINT        NOT NULL,
    recipient_id    BIGINT        NOT NULL,
    sender_id       BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT fk_notifications_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_notifications_recipient FOREIGN KEY (recipient_id) REFERENCES users (id),
    CONSTRAINT fk_notifications_sender FOREIGN KEY (sender_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE timetable_entries (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    day_of_week     ENUM ('FRIDAY','MONDAY','SATURDAY','SUNDAY','THURSDAY','TUESDAY','WEDNESDAY') NOT NULL,
    start_time      TIME         NOT NULL,
    end_time        TIME         NOT NULL,
    room            VARCHAR(100),
    topic           VARCHAR(200),
    notes           VARCHAR(500),
    active          BIT          NOT NULL,
    organization_id BIGINT       NOT NULL,
    batch_id        BIGINT       NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_timetable_organization FOREIGN KEY (organization_id) REFERENCES organizations (id),
    CONSTRAINT fk_timetable_batch FOREIGN KEY (batch_id) REFERENCES batches (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE audit_logs (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    actor_user_id   BIGINT,
    actor_email     VARCHAR(255),
    action          ENUM ('CREATE','DELETE','DOWNLOAD','EXPORT','LOGIN','LOGOUT','PAYMENT','STATUS_CHANGE','UPDATE','UPLOAD','VIEW') NOT NULL,
    entity_type     VARCHAR(100) NOT NULL,
    entity_id       BIGINT,
    organization_id BIGINT,
    details         VARCHAR(2000),
    created_at      DATETIME(6)  NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_audit_created_at (created_at),
    INDEX idx_audit_action (action),
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_org (organization_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
