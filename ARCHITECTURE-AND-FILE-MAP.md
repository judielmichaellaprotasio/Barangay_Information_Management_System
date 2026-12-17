# Architecture and file map

**Status:** Provider-neutral plan. The cloud provider, database host, and production domains have not been selected.

## What exists now

```text
Barangay_Information_Management_System_Backend/
  .dockerignore
  .env.example
  .gitignore
  README.md
  ARCHITECTURE-AND-FILE-MAP.md
  IMPLEMENTATION-ROADMAP.md
  CODE-STYLE-AND-STRUCTURE.md
  compose.yaml
  database/
    migrations/
      001_staff_accounts.sql
      002_security_events.sql
      003_login_rate_limits.sql
  docker/
    Dockerfile
    apache-vhost.conf
    security.conf
  scripts/
    setup-local.ps1
  security/
    README.md
    01-SECURITY-REQUIREMENTS.md
    02-AUTHENTICATION-AUTHORIZATION.md
    03-DATABASE-AND-SQL.md
    04-INPUT-OUTPUT-AND-XSS.md
    05-SESSIONS-CSRF-AND-API.md
    06-DATA-PROTECTION-AND-OPERATIONS.md
    07-SECURITY-TEST-PLAN.md
    08-SEPARATE-STAFF-PORTAL.md
    09-LOGGING-AND-MONITORING.md
    DATA-INVENTORY-TEMPLATE.md
  staff-portal/
    public/                 # Only this folder should be web-accessible
    src/                    # PHP code; keep outside the document root
      Auth/
        AuthService.php
        StaffRepository.php
      Logging/
        SecurityEventLogger.php
      Security/
        LoginRateLimiter.php
```

The current staff portal has a login page, logout action, protected placeholder dashboard, login-rate-limit service, and database-backed security-event logger. The existing BIMS demo remains a separate project and still contains its simulated admin module. The new portal is not connected to the demo website or a cloud service.

## Intended future boundary

```text
Public/demo website  --->  HTTPS API  --->  Backend services  --->  Private MySQL
Staff portal         --->  HTTPS API  --->  Backend services  --->  Private MySQL
                                    |
                                    +----> Protected security/operational logs
```

The browser must never connect directly to MySQL. The backend checks identity, role, record-level permission, and input for every operation. The staff portal and public site remain separate clients; their authentication and data access are not interchangeable.

## Suggested future code areas

These are destinations for later implementation, not files that exist yet:

```text
api/
  public/
    index.php               # API entry point; web server document root
  src/
    Auth/                   # Sign-in, sessions, password reset
    Staff/                  # Staff accounts, roles, permissions
    Residents/              # Intake, review, resident records
    Households/             # Households, families, dwellings, properties
    Census/                 # Census cycles, entries, review, snapshots
    Documents/              # Requests, tracking, review, release
    Reports/                # Authorized report queries and exports
    Audit/                  # Security events and record-action audit
    Database/               # PDO setup, migrations, repositories
    Http/                   # Routing, request parsing, responses
    Security/               # Validation, CSRF, authorization, rate limits
```

Keep folders aligned with real code; do not create empty module folders. Give each module its own route/controller, service, repository, and validator only when that responsibility exists. Keep PHP implementation files outside the document root. Select the final API/portal deployment layout after the cloud provider and origin names are known.

## Connection concept

1. The team defines which public and staff tasks need server data.
2. Developers define and document a small API contract for each task.
3. The public website or staff portal sends HTTPS requests to the API.
4. The backend authenticates the caller, validates the request, checks authorization, and queries MySQL with prepared statements.
5. The backend returns only the fields needed by that caller and records appropriate security events.

Do not pass passwords or session tokens in URLs, expose database credentials to JavaScript, or trust a role supplied by the browser. Configure exact allowed origins only after the actual website domains are chosen.
