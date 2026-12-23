-- ============================================================
-- BIMS Backend Database Schema v1.0 — Part 2
-- Evidence, census, migration, documents, private credentials, audit log.
-- Import AFTER bims_schema.sql into the same database.
-- ============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------
-- 9. Evidence files (private object store metadata — doc 07)
--    Actual bytes live in storage/uploads/ OUTSIDE the web root,
--    served only through authorized download endpoints.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evidence_files (
  evidence_id     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_type      ENUM('submission','submission_member','household','resident','life_event','document_request') NOT NULL,
  owner_id        BIGINT UNSIGNED NOT NULL,
  purpose         VARCHAR(120) NOT NULL,
  evidence_type   VARCHAR(60)  NOT NULL,           -- e.g. birth_certificate, valid_id
  availability    ENUM('attached','declared_missing','to_follow') NOT NULL DEFAULT 'attached',
  stored_path     VARCHAR(255) NULL,               -- relative to storage/uploads, random name
  original_name   VARCHAR(255) NULL,               -- shown to authorized staff only
  mime_type       VARCHAR(100) NULL,               -- finfo-detected, NOT client-supplied
  size_bytes      INT UNSIGNED NULL,
  sha256          CHAR(64)     NULL,               -- integrity + duplicate detection
  verification_status ENUM('unverified','verified','rejected') NOT NULL DEFAULT 'unverified',
  verification_method VARCHAR(80) NULL,
  verified_by     INT UNSIGNED NULL,
  verified_at     TIMESTAMP    NULL,
  retention_state ENUM('active','archived','purged') NOT NULL DEFAULT 'active',
  uploaded_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (evidence_id),
  KEY idx_ev_owner (owner_type, owner_id),
  KEY idx_ev_sha (sha256),
  CONSTRAINT fk_ev_verifier FOREIGN KEY (verified_by) REFERENCES staff_accounts (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Evidence access log (doc 07: access logging for every retrieval)
CREATE TABLE IF NOT EXISTS evidence_access_log (
  access_id    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  evidence_id  BIGINT UNSIGNED NOT NULL,
  staff_id     INT UNSIGNED NULL,
  action       ENUM('preview','download','verify','export') NOT NULL,
  accessed_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ip_hash      CHAR(64) NULL,
  PRIMARY KEY (access_id),
  KEY idx_eal_evidence (evidence_id, accessed_at),
  CONSTRAINT fk_eal_ev  FOREIGN KEY (evidence_id) REFERENCES evidence_files (evidence_id) ON DELETE CASCADE,
  CONSTRAINT fk_eal_usr FOREIGN KEY (staff_id) REFERENCES staff_accounts (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE life_events
  ADD CONSTRAINT fk_le_evidence FOREIGN KEY (evidence_id) REFERENCES evidence_files (evidence_id);

-- ------------------------------------------------------------
-- 10. Census cycles and immutable snapshots
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS census_cycles (
  cycle_id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cycle_year    SMALLINT UNSIGNED NOT NULL,
  reference_date DATE       NOT NULL,
  channel_open  TIMESTAMP   NULL,
  channel_close TIMESTAMP   NULL,
  status        ENUM('draft','collection','finalized') NOT NULL DEFAULT 'draft',
  finalized_at  TIMESTAMP   NULL,
  finalized_by  INT UNSIGNED NULL,
  PRIMARY KEY (cycle_id),
  UNIQUE KEY uq_cycle_year (cycle_year),
  CONSTRAINT fk_cc_finalizer FOREIGN KEY (finalized_by) REFERENCES staff_accounts (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Immutable once cycle finalized (enforced in app layer; snapshot JSON)
CREATE TABLE IF NOT EXISTS census_records (
  census_record_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  cycle_id       INT UNSIGNED NOT NULL,
  subject_type   ENUM('resident','household') NOT NULL,
  subject_id     INT UNSIGNED NOT NULL,
  included       TINYINT(1) NOT NULL DEFAULT 1,
  age_at_reference TINYINT UNSIGNED NULL,
  housing_data   LONGTEXT NULL,
  recorded_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (census_record_id),
  UNIQUE KEY uq_census_subject (cycle_id, subject_type, subject_id),
  CONSTRAINT fk_cr_cycle FOREIGN KEY (cycle_id) REFERENCES census_cycles (cycle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 11. Migration batches and source rows
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS migration_batches (
  batch_id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_ref       CHAR(16)     NOT NULL,
  mapping_profile VARCHAR(80)  NOT NULL,
  mapping_version VARCHAR(16)  NOT NULL,
  source_kind     ENUM('csv','xlsx','legacy_export') NOT NULL DEFAULT 'csv',
  status          ENUM('staged','validated','approved','imported','failed','rolled_back') NOT NULL DEFAULT 'staged',
  row_count       INT UNSIGNED NOT NULL DEFAULT 0,
  imported_by     INT UNSIGNED NULL,
  imported_at     TIMESTAMP    NULL,
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (batch_id),
  UNIQUE KEY uq_mb_ref (batch_ref),
  CONSTRAINT fk_mb_user FOREIGN KEY (imported_by) REFERENCES staff_accounts (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS migration_rows (
  row_id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  batch_id       INT UNSIGNED NOT NULL,
  sheet_name     VARCHAR(80)  NULL,
  row_key        VARCHAR(120) NOT NULL,
  original_row   LONGTEXT     NOT NULL,           -- raw source row preserved (JSON)
  source_record_id VARCHAR(120) NULL,
  source_year    SMALLINT UNSIGNED NULL,
  effective_date DATE NULL,                       -- date-only source value
  intake_meta    LONGTEXT NULL,                   -- intake metadata kept distinct
  linked_resident_id INT UNSIGNED NULL,
  status         ENUM('pending','linked','created','failed') NOT NULL DEFAULT 'pending',
  error_note     VARCHAR(255) NULL,
  PRIMARY KEY (row_id),
  UNIQUE KEY uq_mrow_key (batch_id, row_key),
  CONSTRAINT fk_mrow_batch FOREIGN KEY (batch_id) REFERENCES migration_batches (batch_id) ON DELETE CASCADE,
  CONSTRAINT fk_mrow_res   FOREIGN KEY (linked_resident_id) REFERENCES residents (resident_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 12. Barangay documents: types, versioned requirements, requests
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS document_types (
  doc_type_id   SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  type_code     VARCHAR(40)  NOT NULL,
  type_name     VARCHAR(120) NOT NULL,
  fee_amount    DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  validity_days SMALLINT UNSIGNED NULL,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (doc_type_id),
  UNIQUE KEY uq_dt_code (type_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO document_types (type_code, type_name, fee_amount, validity_days) VALUES
  ('BARANGAY_CLEARANCE',   'Barangay Clearance',        50.00, 365),
  ('CERT_OF_RESIDENCY',    'Certificate of Residency',  50.00, 365),
  ('CERT_OF_INDIGENCY',    'Certificate of Indigency',   0.00, 180),
  ('BARANGAY_ID',          'Barangay Identification',   75.00, 1095),
  ('FIRST_TIME_JOB_SEEKER','First Time Job Seeker Cert', 0.00, 180),
  ('BUSINESS_CLEARANCE',   'Barangay Business Clearance',150.00, 365);

-- Versioned requirement sets (doc 06: every issuance gate is versioned)
CREATE TABLE IF NOT EXISTS document_requirements (
  requirement_set_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  doc_type_id    SMALLINT UNSIGNED NOT NULL,
  version        SMALLINT UNSIGNED NOT NULL,
  requirements   LONGTEXT     NOT NULL,           -- JSON array of requirement specs
  effective_from DATE         NOT NULL,
  effective_to   DATE         NULL,
  created_by     INT UNSIGNED NULL,
  PRIMARY KEY (requirement_set_id),
  UNIQUE KEY uq_dr_version (doc_type_id, version),
  CONSTRAINT fk_dr_type FOREIGN KEY (doc_type_id) REFERENCES document_types (doc_type_id),
  CONSTRAINT fk_dr_user FOREIGN KEY (created_by) REFERENCES staff_accounts (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS document_requests (
  request_id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_ref       CHAR(24)     NOT NULL,          -- high-entropy, shown to applicant
  doc_type_id       SMALLINT UNSIGNED NOT NULL,
  requirement_set_id INT UNSIGNED NULL,
  applicant_resident_id INT UNSIGNED NULL,
  applicant_name    VARCHAR(160) NOT NULL,          -- snapshot; independent verification
  applicant_contact VARCHAR(120) NULL,
  purpose           VARCHAR(200) NULL,
  status            ENUM('pending','requirements_missing','in_review','approved','ready_for_pickup','released','rejected','cancelled') NOT NULL DEFAULT 'pending',
  control_number    VARCHAR(32)  NULL,              -- issued only after all gates pass
  issue_snapshot    LONGTEXT     NULL,              -- immutable issued projection (JSON)
  issued_at         TIMESTAMP    NULL,
  issued_by         INT UNSIGNED NULL,
  payment_status    ENUM('unpaid','paid','exempt') NOT NULL DEFAULT 'unpaid',
  paid_amount       DECIMAL(10,2) NULL,
  released_at       TIMESTAMP    NULL,
  released_to       VARCHAR(160) NULL,
  released_by       INT UNSIGNED NULL,
  copies            SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  revision          INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (request_id),
  UNIQUE KEY uq_dreq_ref (request_ref),
  UNIQUE KEY uq_dreq_control (control_number),
  KEY idx_dreq_status (status, created_at),
  CONSTRAINT fk_dreq_type     FOREIGN KEY (doc_type_id) REFERENCES document_types (doc_type_id),
  CONSTRAINT fk_dreq_reqset   FOREIGN KEY (requirement_set_id) REFERENCES document_requirements (requirement_set_id),
  CONSTRAINT fk_dreq_resident FOREIGN KEY (applicant_resident_id) REFERENCES residents (resident_id),
  CONSTRAINT fk_dreq_issuer   FOREIGN KEY (issued_by) REFERENCES staff_accounts (staff_id),
  CONSTRAINT fk_dreq_releaser FOREIGN KEY (released_by) REFERENCES staff_accounts (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS request_status_history (
  history_id   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id   BIGINT UNSIGNED NOT NULL,
  from_status  VARCHAR(32) NULL,
  to_status    VARCHAR(32) NOT NULL,
  changed_by   INT UNSIGNED NULL,
  reason       VARCHAR(255) NULL,
  changed_at   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (history_id),
  KEY idx_rsh_request (request_id, changed_at),
  CONSTRAINT fk_rsh_req  FOREIGN KEY (request_id) REFERENCES document_requests (request_id) ON DELETE CASCADE,
  CONSTRAINT fk_rsh_user FOREIGN KEY (changed_by) REFERENCES staff_accounts (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Private access credentials (doc 07): request-bound PIN, verifier-only storage,
-- versioned; rotation revokes sessions (app layer).
CREATE TABLE IF NOT EXISTS request_credentials (
  credential_id  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id     BIGINT UNSIGNED NOT NULL,
  pin_verifier   VARCHAR(255) NOT NULL,           -- password_hash of PIN, never the PIN
  credential_version INT UNSIGNED NOT NULL DEFAULT 1,
  expires_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at     TIMESTAMP    NULL,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (credential_id),
  KEY idx_rc_request (request_id, credential_version),
  CONSTRAINT fk_rc_req FOREIGN KEY (request_id) REFERENCES document_requests (request_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Demo workspace state: all staff frontend modules persist their complete
-- workflow state here. This is a demo integration bridge; production should
-- normalize module writes into their domain tables.
CREATE TABLE IF NOT EXISTS workspace_state (
  staff_id     INT UNSIGNED NOT NULL,
  state_json   LONGTEXT     NOT NULL,
  revision     INT UNSIGNED NOT NULL DEFAULT 1,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (staff_id),
  CONSTRAINT fk_workspace_staff FOREIGN KEY (staff_id) REFERENCES staff_accounts (staff_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS public_workspace_state (
  state_key    CHAR(36)     NOT NULL,
  state_json   LONGTEXT     NOT NULL,
  revision     INT UNSIGNED NOT NULL DEFAULT 1,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (state_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Throttle for private lookup/PIN attempts
CREATE TABLE IF NOT EXISTS access_attempts (
  attempt_id   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_ref  VARCHAR(24) NOT NULL,
  ip_hash      CHAR(64)    NOT NULL,
  success      TINYINT(1)  NOT NULL DEFAULT 0,
  attempted_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (attempt_id),
  KEY idx_aa_lookup (request_ref, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 13. Audit log — append-only with tamper-evident hash chain
--     row_hash = SHA256(prev_hash || canonical payload)
--     App layer computes; DB user for app has NO UPDATE/DELETE here.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
  audit_id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_staff_id INT UNSIGNED NULL,
  actor_label   VARCHAR(120) NULL,               -- e.g. 'public:anonymous'
  authority     VARCHAR(80)  NULL,               -- grant/policy that authorized the action
  action        VARCHAR(80)  NOT NULL,           -- e.g. auth.login, resident.create
  record_type   VARCHAR(60)  NULL,
  record_id     VARCHAR(60)  NULL,
  scope         VARCHAR(120) NULL,               -- field/member/subject scope
  decision      VARCHAR(40)  NULL,
  reason        VARCHAR(500) NULL,
  change_detail LONGTEXT     NULL,               -- permitted before/after values (JSON)
  request_ref   VARCHAR(24)  NULL,
  outcome       ENUM('success','denied','failed') NOT NULL DEFAULT 'success',
  ip_hash       CHAR(64)     NULL,
  prev_hash     CHAR(64)     NULL,
  row_hash      CHAR(64)     NOT NULL,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (audit_id),
  KEY idx_audit_action (action, created_at),
  KEY idx_audit_record (record_type, record_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- Seed: roles + core permissions + grants + bootstrap admin
-- Roles follow doc 07 (staff, barangay admin, system admin,
-- Secretary, official).
-- ============================================================
INSERT INTO roles (role_code, role_name, description) VALUES
  ('super_admin',     'Super Administrator',   'Full system control, grant management, audit access'),
  ('system_admin',    'System Administrator',  'Accounts, settings, schema migrations'),
  ('barangay_admin',  'Barangay Administrator','All modules within barangay policy'),
  ('secretary',       'Secretary',             'Verification, sensitive decisions, document issuance gates'),
  ('official',        'Barangay Official',     'Read access to reports and official projections'),
  ('staff',           'Staff',                 'Day-to-day records and intake operations');

INSERT INTO permissions (perm_code, description) VALUES
  ('resident.view',                'View resident records (non-sensitive fields)'),
  ('resident.view_sensitive',      'View sensitive resident data (separate gated table)'),
  ('resident.view_health',         'View resident health-related sensitive fields'),
  ('resident.create',              'Register new residents'),
  ('resident.update',              'Edit resident records'),
  ('resident.delete',              'Soft-delete resident records'),
  ('household.manage',             'Create and edit households'),
  ('family.manage',                'Create and edit families'),
  ('property.manage',              'Manage property records'),
  ('business.manage',              'Manage business records'),
  ('business.verify',              'Verify business records and clearances'),
  ('lifeevent.manage',             'Record births, deaths, marriages and other life events'),
  ('submission.review',            'Review incoming census submissions'),
  ('submission.decide',            'Approve or reject submissions'),
  ('evidence.view',                'List and preview evidence files'),
  ('evidence.download',            'Download evidence files (audited)'),
  ('evidence.verify',              'Mark evidence as verified or rejected'),
  ('evidence.delete',              'Purge or archive evidence files'),
  ('document.request.view',        'View document requests'),
  ('document.approve',             'Approve or reject document requests'),
  ('document.issue',               'Issue control numbers for released documents'),
  ('document.release',             'Release documents for pickup (final gate)'),
  ('document.requirements.manage', 'Manage per-document requirement sets'),
  ('census.manage',                'Create and operate census cycles'),
  ('census.finalize',              'Finalize census cycles (locks snapshots)'),
  ('migration.stage',              'Stage legacy data import batches'),
  ('migration.approve',            'Approve staged migration batches'),
  ('migration.import',             'Execute approved migration batches'),
  ('report.view',                  'View reports and dashboards'),
  ('report.export',                'Export reports (CSV/PDF)'),
  ('audit.view',                   'View the audit trail'),
  ('audit.view_detail',            'View audit detail and run chain verification'),
  ('user.manage',                  'Create and manage staff accounts'),
  ('role.grant',                   'Assign roles to staff'),
  ('settings.manage',              'Change system settings'),
  ('staff.password.rotate',        'Rotate own password');

-- super_admin: everything
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM roles r CROSS JOIN permissions p WHERE r.role_code='super_admin';

-- system_admin: user/role/settings/audit + report
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM roles r JOIN permissions p
  ON p.perm_code IN ('user.manage','role.grant','settings.manage','audit.view','audit.view_detail','report.view')
WHERE r.role_code='system_admin';

-- barangay_admin: operational everything, not user/role/settings
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM roles r JOIN permissions p
  ON p.perm_code NOT IN ('user.manage','role.grant','settings.manage')
WHERE r.role_code='barangay_admin';

-- secretary: verification/decisions/sensitive views/issuance
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM roles r JOIN permissions p
  ON p.perm_code IN ('resident.view','resident.view_sensitive','resident.view_health','resident.update',
                     'submission.review','submission.decide','evidence.view','evidence.verify',
                     'document.request.view','document.approve','document.issue','document.release',
                     'census.manage','report.view','audit.view')
WHERE r.role_code='secretary';

-- official: read-only reports
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM roles r JOIN permissions p
  ON p.perm_code IN ('report.view','resident.view')
WHERE r.role_code='official';

-- staff: records + intake + evidence handling
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM roles r JOIN permissions p
  ON p.perm_code IN ('resident.view','resident.create','resident.update','household.manage',
                     'family.manage','property.manage','business.manage','lifeevent.manage',
                     'submission.review','evidence.view','evidence.download',
                     'document.request.view','report.view','staff.password.rotate')
WHERE r.role_code='staff';

-- Bootstrap admin — password is 'ChangeMe#2026'; account_status='inactive' and
-- must_rotate=1 mean it CANNOT be used until an administrator activates it and
-- sets a new password (see scripts/create_admin.php). This is deliberate:
-- no default active account ships with the schema.
INSERT INTO staff_accounts (username, email, password_hash, full_name, account_status, must_rotate, password_set_at)
VALUES ('admin', NULL,
  '$2y$10$Y0b8Yv0mQ6ZqzV1sDq0A4.mL0BCU7Cw0W7sBz6mU3x5j1Vv1Yz3Xe',
  'System Administrator', 'inactive', 1, NULL);

INSERT INTO staff_roles (staff_id, role_id)
SELECT s.staff_id, r.role_id FROM staff_accounts s, roles r
WHERE s.username='admin' AND r.role_code='super_admin';

-- ============================================================
-- PORTABILITY NOTES FOR CLOUD MIGRATION
-- 1. Export: mysqldump --single-transaction --routines --triggers bims > bims.sql
-- 2. Import into any MySQL-compatible host (RDS, Cloud SQL, Azure Database
--    for MySQL, cPanel/Cloudways MySQL). NOT directly into Supabase (Postgres)
--    or Firebase (NoSQL) — convert first if those providers are chosen.
-- 3. utf8mb4_unicode_ci works on both MySQL and MariaDB; do not change to
--    utf8mb4_0900_ai_ci (MySQL 8 only) — it breaks MariaDB/XAMPP restores.
-- 4. Audit-log integrity: after import, verify hash chain with
--    scripts/verify_audit_chain.php.
-- ============================================================
