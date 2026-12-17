CREATE TABLE security_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    event_type VARCHAR(80) NOT NULL,
    outcome VARCHAR(32) NOT NULL,
    actor_staff_id BIGINT UNSIGNED NULL,
    subject_fingerprint CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
    source_ip VARCHAR(45) NULL,
    user_agent VARCHAR(512) NULL,
    metadata JSON NOT NULL,
    occurred_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_security_events_occurred_at (occurred_at),
    KEY idx_security_events_actor (actor_staff_id, occurred_at),
    KEY idx_security_events_subject (subject_fingerprint, occurred_at)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
