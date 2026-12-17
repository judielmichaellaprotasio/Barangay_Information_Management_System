# BIMS backend and staff portal

This is a separate PHP project beside the BIMS demo. The existing BIMS folder and its demo/admin pages are intentionally left in place and unchanged.

**Status:** Provider-neutral local deployment scaffold with staff sign-in, login throttling, and security-event storage. It is not production-ready. The team has not selected a cloud provider or created the cloud database/server. No real accounts, credentials, resident data, or default PINs are included.

## Start here

1. [ARCHITECTURE-AND-FILE-MAP.md](./ARCHITECTURE-AND-FILE-MAP.md) — what exists now and where future pieces belong.
2. [IMPLEMENTATION-ROADMAP.md](./IMPLEMENTATION-ROADMAP.md) — ordered steps, decisions the student team owns, and checks before production.
3. [CODE-STYLE-AND-STRUCTURE.md](./CODE-STYLE-AND-STRUCTURE.md) — simple PHP/OOP conventions for future work.
4. [security/README.md](./security/README.md) — security guidance and data inventory.

## Project layout

- `staff-portal/public/` — document root and staff-facing login/dashboard pages.
- `staff-portal/src/` — authentication, account repository, rate limiter, event logger, and session helpers; keep this outside the document root.
- `database/migrations/` — reviewed schema changes; no user or secret is seeded.
- `security/` — security requirements, architecture notes, SQL guide, data inventory, and verification checklist.

The staff portal is separate from the public/demo website. It must not be used to replace or remove the current demo admin module.

## Local setup with Docker

Requirements: Docker Engine and Docker Compose.

1. Run `.\scripts\setup-local.ps1` in PowerShell. It creates a local `.env` with random development secrets; the file is ignored by Git.
2. Run `docker compose up --build -d`.
3. Open `http://127.0.0.1:8080/login.php`.

The database port is not published to the host. The migrations in `database/migrations/` run automatically only when the local MySQL data volume is first created. There is no staff account seeded, no public registration route, and no default password; sign-in will reject users until the team provisions an account through an approved private process.

Use `docker compose down` to stop the local stack. `docker compose down -v` deletes the local database volume; do not use that command if the volume contains data you need.

The local Compose configuration is for development only. For a cloud deployment, the selected provider must supply the app runtime, managed database, TLS, secret storage, network restrictions, backups, logs, and a production `BIMS_DB_DSN`. Do not deploy the local `.env` or use the Compose MySQL container as a production database.

## Important limitations

- The portal supports sign-in against pre-provisioned staff accounts, a protected placeholder dashboard, account/source login throttling, and basic security-event storage. It does not yet implement the final role/record permission matrix, password recovery, account provisioning, a security-log viewer/alerting/approved retention process, public-site API, or production deployment.
- The rate-limit defaults are five failed attempts per account/source within 15 minutes, followed by a 15-minute block; the project owner must review and approve them. They are not a substitute for provider-level edge protections.
- Do not connect real resident data or use this as a production service until the security checklist is completed and the system is independently reviewed.
- The cloud provider is undecided. Provider-specific TLS, managed-secret, database-networking, backup, monitoring, and deployment settings remain student-team tasks.

Read [IMPLEMENTATION-ROADMAP.md](./IMPLEMENTATION-ROADMAP.md) before choosing or connecting a cloud service. Never put cloud credentials in source files or share them in chat.
