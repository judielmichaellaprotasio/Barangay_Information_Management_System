# Code style and structure

**Status:** Conventions for future PHP work. Keep the implementation understandable to the student team.

## Principles

- Prefer clear names and short, single-purpose methods. Use a class when it represents a stable responsibility; do not add layers or classes only to satisfy an OOP rule.
- Keep HTTP entry points thin: read the request, call a service, and send a response. Put authentication, authorization, database work, and logging in testable components outside `public/`.
- Use one class per file, descriptive namespaces, typed parameters/return values, and dependency injection for dependencies such as PDO.
- Keep SQL in repositories or focused query methods. Use prepared statements for values and database transactions where multiple writes must succeed together.
- Keep HTML templates limited to presentation and escape untrusted output for its context.
- Avoid global mutable state, duplicated validation, giant controller classes, and unreviewed dependencies.
- Add focused tests for authorization, validation, session behavior, and data access as those features are introduced.

## Candidate class responsibilities

Existing classes:

- `StaffRepository` — fetch and update staff account records with prepared SQL.
- `AuthService` — verify credentials, apply throttling, and record sign-in events.
- `LoginRateLimiter` — count failed attempts by account fingerprint and source address.
- `SecurityEventLogger` — store minimized security events in MySQL.

Possible future classes, only when needed:

- `DatabaseConnection` — create a PDO connection from validated runtime configuration.
- `AuthorizationService` — enforce the approved role and record-permission matrix.
- `CsrfGuard` — issue and verify CSRF tokens.
- `Response` — provide small, consistent redirects and HTTP error responses.

Do not put cloud-provider SDK calls throughout these classes. When a provider is chosen, keep provider-specific logging, secrets, and deployment adapters behind small interfaces so core authorization rules remain provider-independent.

## Current scaffold

The bootstrap wires the existing service classes. `auth.php` retains a few small session and CSRF helpers; the page scripts remain thin. Add classes around concrete responsibilities, not speculatively, and test each security behavior as it is introduced.
