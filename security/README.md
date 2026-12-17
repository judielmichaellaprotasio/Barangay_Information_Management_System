# Backend security guide

**Status:** Draft guidance for planning. A plain-PHP/MySQL staff sign-in foundation now exists in the separate backend project. The database, final access rules, deployment controls, and security review are still pending.

This folder contains design guidance and fill-in templates, not trusted configuration or a security certification. It contains no credentials, PINs, or real resident data. Do not enter those here.

The current BIMS application is a frontend prototype. Browser-side sign-in, roles, permissions, and records are not production security. Do not enter real resident information until the backend and its operating controls have been implemented and reviewed.

## Read in this order

1. [01-SECURITY-REQUIREMENTS.md](./01-SECURITY-REQUIREMENTS.md) — security goals and trust boundaries.
2. [02-AUTHENTICATION-AUTHORIZATION.md](./02-AUTHENTICATION-AUTHORIZATION.md) — sign-in and server-side access decisions.
3. [03-DATABASE-AND-SQL.md](./03-DATABASE-AND-SQL.md) — MySQL principles and PHP prepared-statement placeholders.
4. [04-INPUT-OUTPUT-AND-XSS.md](./04-INPUT-OUTPUT-AND-XSS.md) — safe validation, rendering, and browser protections.
5. [05-SESSIONS-CSRF-AND-API.md](./05-SESSIONS-CSRF-AND-API.md) — sessions, CSRF, and API behavior.
6. [06-DATA-PROTECTION-AND-OPERATIONS.md](./06-DATA-PROTECTION-AND-OPERATIONS.md) — secrets, logs, backups, and deployment.
7. [07-SECURITY-TEST-PLAN.md](./07-SECURITY-TEST-PLAN.md) — verification required before production.
8. [DATA-INVENTORY-TEMPLATE.md](./DATA-INVENTORY-TEMPLATE.md) — record approved data fields and their protections before designing tables.
9. [08-SEPARATE-STAFF-PORTAL.md](./08-SEPARATE-STAFF-PORTAL.md) — proposed separation between the demo/public website, staff portal, and backend.
10. [09-LOGGING-AND-MONITORING.md](./09-LOGGING-AND-MONITORING.md) — event logging, privacy, alerting, and investigation responsibilities.

## How to use these documents

The developers should review the requirements together, fill in the inventory and unresolved decisions, and translate agreed requirements into implementation tasks and tests. Do not treat example SQL, placeholder fields, or recommendations as an approved BIMS schema or deployable configuration. Have the finished design and implementation reviewed before using real records.
