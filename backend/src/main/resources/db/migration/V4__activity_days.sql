-- Minutes a counselor really used the web app, per day. What they did is not stored.
CREATE TABLE activity_days (
    id             BIGINT      NOT NULL AUTO_INCREMENT,
    user_id        BIGINT      NOT NULL,
    activity_date  DATE        NOT NULL,
    active_minutes INT         NOT NULL,
    first_at       DATETIME(6) NOT NULL,
    last_at        DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_activity_days_user_date UNIQUE (user_id, activity_date),
    CONSTRAINT fk_activity_days_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
