# BIMS Backend — System Audit

**BIMS** (Barangay Information Management System) — security-hardened, portable
PHP backend. This document is the audit record: what the system is, what
security controls it enforces, how to install it on XAMPP (demo) and on a
cloud host (production), and how to verify it after any change.

> Target reader: the barangay system analyst / auditor running an independent
> review. Each section is written to be checked off, not just read.

---

## 1. Scope and threat model

**In scope**

- A single barangay's records: residents, households, families, properties,
  businesses, life events, submissions, documents, evidence files, census
  snapshots, and the staff that manages them.
- The API surface under `public/index.php` (JSON, Bearer/CSRF-authenticated).
- The MySQL/MariaDB database (two importable `.sql` files).

**Out of scope**

- Multi-tenant / SaaS. One barangay, one database, one deployment.
- The React frontend (shipped separately, frozen in the handoff folder).
- Physical access to the server.

**Primary threats the design answers for**

| Threat | Control | § |
|---|---|---|
| Credential stuffing / brute-force login | DB-backed rate limiting, HMAC-hashed IPs, 429 + Retry-After | 4.2 |
| Sensitive PII leakage | Sensitive columns in a separate table; gated by `resident.view_sensitive`; audit-logged on view | 4.4 |
| Document/evidence tampering or unauthorized access | Files stored **outside the web root** with random 128-bit names; served only through authorized, logged endpoints; traversal-guarded | 4.3 |
| Credential/PIN enumeration | Public request refs are 24-char (128-bit) high-entropy; sequential control numbers are only issued after all release gates pass | 4.5 |
| Audit-log tampering | Append-only, hash-chained log (prev_hash / row_hash) with a CLI + health deep-check | 4.6 |
| Session hijacking / fixation | Hardened `BIMSSID` cookie (HttpOnly, SameSite=Lax, optional Secure), server-side session registry with idle timeout | 4.1 |
| Mass-assignment / injection | Hand-rolled request layer + prepared statements only (PDO, `ATTR_EMULATE_PREPARES=false`); explicit field allow-lists | 4.7 |
| Uploaded-file webshell | `finfo` MIME sniffing + magic-byte re-check + extension block-list + storage outside docroot + `.htaccess` deny | 4.3 |
| Default-credential exposure | Bootstrap admin ships **inactive** with `must_rotate=1`; must be activated by the CLI script | 4.8 |
| Cross-origin request forgery | CSRF synchronizer (`hash_equals`), excluded only for the credential-submitting login endpoint | 4.9 |
| Information disclosure via errors | Uniform 401 on auth failure, neutral 404 (no record-existence disclosure), 500 with generic message | 4.10 |

---

## 2. Architecture

```
bck-end/
├── autoload.php            # PSR-4-lite autoloader for the Bims\ tree (no Composer)
├── .env.example            # configuration template (copy to .env; never commit .env)
├── config/
│   └── config.php          # Bims\Config\Config — env loader + typed accessors
├── app/
│   ├── Core/               # Request, Response, Router, Database, SessionManager
│   ├── Security/           # AuthManager, RBAC, RateLimiter, CSRF, Validator,
│   │                       #   FileGuard, SecurityHeaders, Crypto, SessionGuard
│   ├── Models/             # DocumentRequest, AuditLog (+ domain mappers)
│   ├── Controllers/        # AuthController, ResidentController,
│   │                       #   DocumentRequestController, HealthController
│   └── Health/             # HealthController
├── public/
│   ├── index.php           # front controller: boots config, headers, session, router
│   └── .htaccess          # routes everything to index.php; denies dotfiles
├── storage/
│   ├── uploads/           # evidence files — OUTSIDE the web root (.htaccess deny)
│   └── logs/              # app/audit logs (.htaccess deny)
├── database/
│   ├── bims_schema.sql     # part 1: core + RBAC + residents + submission
│   └── bims_schema_part2.sql # part 2: evidence, census, documents, audit
└── scripts/
    ├── create_admin.php           # CLI: activate the shipped admin account
    └── verify_audit_chain.php     # CLI: verify the hash-chained audit log
```

**Request flow**

1. Apache `mod_rewrite` → `public/index.php` (the only entry point; no other PHP is reachable from the web root).
2. `index.php` loads config → sends security headers → boots the session → builds the `Router`.
3. CSRF check on all mutating verbs except the login endpoint.
4. Router dispatches to a controller. Controllers call Security services, which call `Database` (PDO prepared statements only).
5. Every state change writes a `request_status_history` and/or `audit_log` row.

**Demo database integration**

- Staff frontend modules save their complete workflow state to `workspace_state`.
- Public registration and document request pages save their workflow state to
  `public_workspace_state`.
- Resident creation/update uses the resident API directly.
- Public document requests and evidence uploads use dedicated API endpoints.
- This state bridge is intentionally demo-only. A production deployment should
  normalize writes into the domain tables instead of storing the complete
  frontend state as JSON.

**Namespaces** (autoloader, hand-rolled — no Composer dependency, so a bare LAMP host works out of the box):

`Bims\Core`, `Bims\Security`, `Bims\Models`, `Bims\Controllers`, `Bims\Health`, `Bims\Config`.

---

## 3. Data model

Two import files, in order, into a database named `bims`:

**Part 1 (`bims_schema.sql`)** — `schema_migrations`, `settings`, `puroks`,
RBAC (`roles`, `permissions`, `role_permissions`), `staff_accounts`,
`staff_roles`, `staff_sessions`, `login_attempts`, `residents`,
`residents_sensitive`, `households`, `household_members`, `families`,
`family_members`, `properties`, `businesses`, `life_events`, `submissions`,
`submission_members`, `review_decisions`.

**Part 2 (`bims_schema_part2.sql`)** — `evidence_files`,
`evidence_access_log`, `census_cycles`, `census_records`, `migration_batches`,
`migration_rows`, `document_types`, `document_requirements`,
`document_requests`, `request_status_history`, `request_credentials`,
`access_attempts`, `audit_log`, plus the roles/permissions/grants seed and the
**inactive bootstrap admin**.

**Portability choices (why this moves from XAMPP to a cloud host cleanly)**

- InnoDB + `utf8mb4` / `utf8mb4_unicode_ci` (never the MySQL-8-only `utf8mb4_0900_ai_ci`, which would break MariaDB on XAMPP and on the majority of cloud LAMP hosts).
- No stored procedures, no triggers, no engine-specific types. JSON columns are `LONGTEXT`, validated in the application layer — so the schema is identical whether the server is MariaDB 10.x (XAMPP) or MySQL 8 (cloud).
- The DSN in `config.php` is `mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4`. On XAMPP that's `127.0.0.1:3306`; on a cloud host it's whatever the provider gives you (or a Unix socket by changing the driver string) — one line in `.env`.
- **Migration path:** `mysqldump bims > bims.sql` on XAMPP → import into the cloud database. No schema conversion needed. (Supabase/Postgres and Firebase/NoSQL are *not* drop-in targets; the design deliberately stays on the MySQL family for this reason.)

**Key invariants**

- `residents_sensitive` holds the sensitive PII (national ID, health records, etc.) in a table **separate** from `residents`. Staff without `resident.view_sensitive` can never query it; a view is audit-logged with the actor's hashed IP.
- `document_requests.request_ref` — 24 hex chars (~128 bits), server-issued. Public lookups (residents checking a document) use this and are rate-limited; sequential guessing is infeasible.
- `document_requests.control_number` — sequential, human-readable, **only** issued when `releaseGates()` passes (approved + payment cleared + active credential + all evidence verified). It is the durable public ID for physical pickup.
- `document_requests.revision` — optimistic lock. `transition()` and `issue()` re-check the revision; a concurrent edit surfaces as HTTP 409, not silent overwrite.
- `audit_log` — append-only hash chain (§4.6).
- `staff_accounts.must_rotate` — when `1`, the session is server-side restricted to `staff.password.rotate` and `logout` only.

---

## 4. Security controls (audit checklist)

Each item: **what to verify** and **where**. Tick during review.

### 4.1 Sessions
- [ ] Cookie `BIMSSID` is `HttpOnly` and `SameSite=Lax`; `Secure` flag on when `SESSION_SECURE_COOKIES=true` (required for any HTTPS cloud deploy). → `app/Security/SessionManager.php` / `config.php`
- [ ] Idle timeout enforced server-side via the `staff_sessions` registry (`expires_at`), independent of PHP session persistence. → `auth_manager` + schema

### 4.2 Rate limiting / brute-force
- [ ] Login failures recorded per **HMAC-hash of the client IP** (never the raw IP stored) in `login_attempts` / `access_attempts`. → `app/Security/RateLimiter.php::hashIp`
- [ ] Thresholds from env: `AUTH_MAX_ATTEMPTS` (default 5) within `AUTH_LOCKOUT_MINUTES` (default 15) → HTTP 429 with a real `Retry-After` integer. → `AuthController::login`
- [ ] Public request-status lookups throttled separately (`RateLimiter::accessBlocked`, 10-min window). → `DocumentRequestController::publicStatus`

### 4.3 File / evidence integrity
- [ ] Evidence bytes live in `storage/uploads/` **outside the document root**; `storage/uploads/.htaccess` denies all access as defense-in-depth (misconfigured docroot can't reach them).
- [ ] `FileGuard::store` rejects on: size limit, script-extension lookalikes, client-MIME spoofing (uses `finfo` magic sniffing, not the client-supplied MIME), magic-byte mismatch, and double-extensions. Stored under a random 128-bit name; original name is DB metadata only.
- [ ] `FileGuard::resolve` (used by download endpoints) runs a `realpath` + prefix check so `../` traversal returns `null`.
- [ ] `ANTIVIRUS HOOK` in `FileGuard::store` is a marked integration point — enable ClamAV before the cloud phase. **(Known limitation, §6.)**

### 4.4 PII / sensitive-data gating
- [ ] Sensitive fields served **only** when the staff session carries `resident.view_sensitive`; the view is audit-logged with the actor's hashed IP. → `ResidentController::show`
- [ ] Public endpoints (`document_types`, request status) never include PII.

### 4.5 Document credentials
- [ ] `request_credentials` are versioned; `issue()` revokes the prior version and re-checks the release gate inside the transaction. → `DocumentRequest::issue`
- [ ] No control number is minted until every gate passes; `GATES_OPEN` maps to 422, never a partial issue.

### 4.6 Audit integrity
- [ ] `audit_log` rows are hash-chained: `row_hash = SHA256(prev_hash ‖ canonical_payload)`; `prev_hash` points at the prior row. Any edit/insert/delete of a past row breaks the chain.
- [ ] Verify with `php scripts/verify_audit_chain.php` (exit 0 = intact), or `GET /api/health?deep=1` (admin only). → `AuditLog::verify`, `HealthController::status`
- [ ] Corrections are new rows (`decision='reversal'`), never in-place edits.

### 4.7 Injection / mass-assignment
- [ ] All SQL is prepared via `Database::run/one/all/insert/transaction` (PDO, real prepares). Search the tree for string-built SQL with `?` — there is none; `$_GET`/`$_POST` are only read through `Request` accessors.
- [ ] Controllers write explicit column allow-lists; user input is never interpolated into the SQL text.

### 4.8 Default credentials
- [ ] The seeded `admin` row is `account_status='inactive'`, `must_rotate=1`, with a placeholder password. It **cannot log in** until `scripts/create_admin.php` runs. → `bims_schema_part2.sql` seed + `scripts/create_admin.php`
- [ ] `create_admin.php` enforces a ≥12-char mixed-class password, uses Argon2id (or bcrypt), and logs the activation to the audit chain.

### 4.9 CSRF
- [ ] Synchronizer token (`CSRF::token`) required on POST/PUT/PATCH/DELETE. Login is exempt (it's the credential endpoint, and the session cookie is not yet established). → `public/index.php`, `app/Security/CSRF.php`
- [ ] Token validated with `hash_equals` (timing-safe).

### 4.10 Error handling / disclosure
- [ ] Uniform 401 on bad credentials (no user-vs-password distinction → no enumeration). Neutral 404 on missing records. 500 with a generic message; the exception is logged, not echoed. → `Response::serverError`
- [ ] `SecurityHeaders` sends CSP `default-src 'none'`, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, HSTS (on HTTPS).

---

## 5. Installation

### 5.1 XAMPP (demo)

1. Start Apache and MariaDB from the XAMPP Control Panel.
2. Create the database: in phpMyAdmin (or `mysql -u root`), run
   `CREATE DATABASE bims CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
3. Import, **in order**, into `bims`:
   - `database/bims_schema.sql`
   - `database/bims_schema_part2.sql`
4. Point Apache's document root (or a vhost) at `bck-end/public`.
5. Copy the config and set the key:
   ```
   copy .env.example .env
   # generate a 32-byte key, paste into APP_KEY in .env:
   php -r "echo base64_encode(random_bytes(32));"
   ```
   XAMPP defaults: `DB_HOST=127.0.0.1`, `DB_USER=root`, `DB_PASS=` (empty).
   `SESSION_SECURE_COOKIES=false` is correct for the local demo (no TLS yet).
6. Activate the admin account (replaces the inactive placeholder):
   ```
   php scripts/create_admin.php admin "A strong password"
   ```
   Log in at `/api/auth/login`; the account's `must_rotate` is cleared by the script,
   so it is immediately usable.
7. Confirm health: `GET /api/health` (liveness) and `?deep=1` (audit chain).

### 5.2 Cloud LAMP host (production, after barangay approval)

1. Provision a MySQL-family host (MySQL 8 or MariaDB 10.x/11). **Do not** use
   Postgres-only or NoSQL-only products without a migration project.
2. **Migrate data** from the demo by dumping it:
   ```
   mysqldump --routines --triggers bims > bims_export.sql
   ```
   Import `bims_export.sql` into the new database. Schema needs no conversion
   (see §3 portability notes).
3. Place the code so only `public/` is the document root; `storage/` and
   `database/` must be **outside** it.
4. Configure `.env` (or your secrets manager / real environment variables,
   which override the file) with the cloud DSN. Set:
   - `SESSION_SECURE_COOKIES=true`
   - `APP_ENV=production`, `APP_DEBUG=false`
   - a fresh `APP_KEY`
5. Terminate TLS in front of Apache; HSTS is then sent by `SecurityHeaders`.
6. Re-verify: `php scripts/verify_audit_chain.php` against the production DB,
   and confirm `GET /api/health?deep=1` returns 200.
7. **Before enabling uploads**, wire ClamAV into the `ANTIVIRUS HOOK` in
   `FileGuard` (§4.3).

---

## 6. Known limitations & follow-ups

1. **Antivirus not yet integrated.** `FileGuard` has a marked hook; ClamAV must
   be installed and called before the cloud phase. (Demo: acceptable, no public
   uploads exposed.)
2. **Hand-rolled autoloader / no Composer.** Chosen for XAMPP + bare-cloud
   portability. If the cloud host allows Composer, dependencies can be
   formalized; nothing here is a hard blocker.
3. **No PHPUnit suite in this deliverable.** `scripts/demo_smoke_test.php`
   verifies the XAMPP configuration, database schema, public path handling and
   audit chain; a PHPUnit pass is recommended for the cloud phase.
4. **Census `census_records` and `issue_snapshot` JSON** are app-layer
   validated (`LONGTEXT`), not DB-validated JSON. Correct on both engines, but
   a malformed write is caught at read time — add a DB-level check only if a
   future engine supports `JSON` type uniformly.
5. **Raw `$_SERVER['REMOTE_ADDR']`** is the IP source. If this sits behind a
   reverse proxy / LB in production, replace with the trusted `X-Forwarded-For`
   (validate the proxy first). `Request::clientIp()` is the single place to do it.
6. **Bootstrap admin password** is a documented placeholder; it must not be
   used after `create_admin.php`. Rotate again if the account has been exposed.

---

## 7. Verification checklist (run at every change)

- [ ] `php -l` on every file you touched.
- [ ] `GET /api/health` → 200 (DB liveness).
- [ ] `GET /api/health?deep=1` → 200 (audit chain intact).
- [ ] `php scripts/verify_audit_chain.php` → exit 0.
- [ ] No user input reaches SQL except through `Database::*` prepared statements.
- [ ] Any new endpoint with a state change writes an `audit_log` row.
- [ ] `.env` is not committed; `APP_KEY` is real (not the placeholder).
- [ ] Sensitive PII endpoints are permission-gated and audit-logged.

*End of audit document. Generated for the BIMS backend; re-run the §7 checklist
after any code or schema change before re-issuing this file.*
