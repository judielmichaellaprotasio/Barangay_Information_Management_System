# Security logging and monitoring

**Status:** Requirements only. No cloud logging provider, alert service, retention period, or incident owner has been selected.

## What exists today

The staff sign-in foundation records login success/failure, a rate-limit threshold event, CSRF rejection, logout, and session-expiry events in the `security_events` database table. Login throttling uses the `login_rate_limits` table. Repeated requests while already blocked are not individually written as events, to avoid log-flooding. No security-admin interface, alerting, provider-side retention, or audit viewer is implemented. PHP error logging is not a security audit trail.

Local Docker traffic records the peer address seen by Apache, which may be a container bridge address. In cloud, the peer may be a load balancer. The current code intentionally does not trust forwarded-IP headers; configure trusted-proxy handling only after the provider and proxy topology are known.

## Events to consider

- Sign-in success and failure, disabled-account sign-in, logout, and account recovery.
- Rate-limit triggers and repeated authorization or CSRF failures.
- Staff account creation, disablement, role/permission changes, and other administrative actions.
- Sensitive record access, exports, or changes once those modules exist.
- Application/service failures needed to detect outages or suspicious behavior.

Choose a minimal event set for the approved workflows. Do not log every SQL query or full request/response body.

## Minimize and protect log data

- Use structured events with a timestamp, event type, outcome, and the minimum actor/resource reference needed for investigation.
- For failed sign-in attempts, prefer a keyed pseudonymous identifier when correlation is needed rather than storing the submitted password or full credential form. Do not log passwords, PINs, session/CSRF tokens, secret values, or full resident records.
- Treat IP addresses and user-agent strings as potentially sensitive and imperfect signals. Use client IP headers only when they were set by a specifically trusted reverse proxy; clients can forge forwarding headers.
- An IP address or device string does not prove a person's identity. Logs can support investigation but cannot reliably identify who was behind an attack.
- Restrict log access to named operational/security roles, encrypt logs in transit and at rest, protect them from tampering, set an approved retention period, and record access to the logs.
- Avoid unbounded logging during attack traffic. Apply rate limits, safe event volume controls, and monitoring so logs cannot become a denial-of-service or sensitive-data store.

## Future architecture

The current `SecurityEventLogger` stores minimized events in MySQL so the local foundation can be exercised. It is not tamper-proof and does not replace independent provider-side logs. After provider selection, the student team should export events to a protected provider logging service, configure access and retention, and route alerts there. Keep operational error logs, security event logs, and any official record audit trail conceptually distinct, even if a provider stores them together.

Alert rules, thresholds, on-call/contact ownership, escalation, investigation, and notification procedures must be decided with the project owner. Do not invent a threshold or claim automatic attack attribution without testing.

## Student-team tasks after provider selection

- Decide which event fields and retention periods are approved; review privacy requirements.
- Configure least-privilege log access, encryption, tamper protection, retention, and alerts.
- Test that known safe test events arrive and that secrets and personal record values do not.
- Define who receives alerts, who investigates, and how evidence is preserved.
- Include log access and alert tests in the security review before production.
