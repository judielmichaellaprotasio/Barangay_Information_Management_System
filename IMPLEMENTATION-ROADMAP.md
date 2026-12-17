# Implementation roadmap

**Purpose:** Give the student team a clear, staged path without choosing a cloud provider or completing every feature in advance.

## Confirmed project scope

The requested backend scope includes staff authentication and sessions, staff accounts and permissions, resident intake and records, households/families/properties, Census, document requests and tracking, audit/security logs, and reports/exports.

Build and test with synthetic data only. The existing BIMS frontend is a prototype reference, not an approved database schema or production authorization policy. Keep its demo login and admin pages intact.

The local backend can be made provider-neutral and runnable with Docker. Production deployment cannot be completed until the project owner selects a cloud provider and the team configures its domain, TLS, managed database, private networking, secret storage, backups, logs, and deployment access. Do not describe the backend as production-ready until those settings and the security review are complete.

Organize implementation by module as in [ARCHITECTURE-AND-FILE-MAP.md](./ARCHITECTURE-AND-FILE-MAP.md). Complete and review the field inventory and permission matrix before using real data or enabling sensitive fields.

## Stage 1 — Confirm requirements (student team)

- Agree on the records and workflows the system actually needs.
- Complete [security/DATA-INVENTORY-TEMPLATE.md](./security/DATA-INVENTORY-TEMPLATE.md) using descriptions only; do not put real personal information in the template.
- Define staff roles and a permission matrix, including record-level and field-level restrictions.
- Agree on account creation/recovery, session expiry, data retention/deletion, audit needs, and who approves access.
- Ask the responsible project/Barangay contacts to review data-handling and applicable policy/legal requirements.

**Exit check:** The team can explain who may perform each action, on which records, and why each stored field is needed.

## Stage 2 — Run the local foundation (student team, with implementation help as needed)

- Install/start Docker Engine and Compose, then run `scripts/setup-local.ps1` to generate ignored, random local secrets.
- Start the PHP/MySQL local stack with `docker compose up --build -d`; only the web port is bound to loopback.
- Confirm the MySQL migrations create the staff, security-event, and rate-limit tables.
- Provision a synthetic staff account through a controlled process; do not add a default password or public registration.
- Test successful/failed login, logout, session expiry, CSRF rejection, disabled-account denial, and account/source rate limiting.
- Confirm security events are recorded without raw passwords, session tokens, or full email addresses.

**Current blocker:** Local Docker setup and MySQL integration must still be run and verified. No staff account is provisioned.

## Stage 3 — Choose cloud services (student team and project owner)

Compare providers using the project's needs, not a preselected vendor:

- Data location/residency, privacy terms, security certifications, support, and shared-responsibility model.
- Managed PHP application hosting and managed MySQL options, service availability, maintenance, and upgrade support.
- Private networking, identity and access management, secret storage, TLS/domain support, firewall/WAF options, and audit logs.
- Backup/restore guarantees, recovery objectives, monitoring/alerting, expected traffic, total cost, and who will maintain it.

The team/project owner creates and controls cloud accounts, billing, access, and credentials. Do not send cloud passwords, keys, or recovery codes to the assistant or commit them to the project.

**Exit check:** A written provider/service decision, named account owners, budget, deployment region, and recovery plan are approved.

## Stage 4 — Prepare a staging deployment (student team)

- Create separate development/staging/production environments and separate credentials.
- Keep MySQL private to the backend; expose only required HTTPS web/API endpoints.
- Put secrets in the chosen provider's secret manager or protected runtime configuration.
- Configure TLS, least-privilege service/database accounts, backups, deployment permissions, and restricted logs.
- Deploy only synthetic data first. Use reviewed migrations and a repeatable deployment process.
- Configure provider-side log retention, alerts, and trusted-proxy client address handling using [security/09-LOGGING-AND-MONITORING.md](./security/09-LOGGING-AND-MONITORING.md).

**Exit check:** A staging deployment can be restored and tested without using real resident records.

## Stage 5 — Connect the websites (student developers)

- Keep the existing BIMS demo/admin pages available for demonstration; do not move or treat their simulated roles as real authentication.
- Agree on the API contract and authentication model before wiring any frontend feature to it.
- Connect one low-risk workflow at a time; send requests only over HTTPS and return only the required fields.
- Allow only the chosen exact website origins. Use server-side sessions/approved identity flow, CSRF protection for cookie-authenticated changes, and server-side authorization on every API operation.
- Test unauthorized, cross-record, invalid-input, and XSS cases with synthetic data.

**Exit check:** The backend—not browser state—decides access, and the team can demonstrate both allowed and denied requests.

## Stage 6 — Production approval (student team, project owner, independent reviewer)

- Complete the [security test plan](./security/07-SECURITY-TEST-PLAN.md), resolve or formally accept remaining risks, and review the system independently.
- Verify staff account lifecycle, MFA/privileged access decisions, login rate limits, security alerts, backups, restore, and incident-response ownership.
- Confirm data purposes, retention/deletion, access review, support process, and any required organizational approvals.
- Only the authorized project owner should approve the transition to real records.

## How to collaborate

Students should make the provider, data, role, and policy decisions and perform cloud-account setup themselves so they understand the system. Implementation help can explain concepts, review plans, or assist with a specific code step after those decisions. Work incrementally; do not treat this roadmap as approval to deploy or collect real data.
