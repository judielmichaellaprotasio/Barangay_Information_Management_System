# Security requirements

**Status:** Draft — confirm these requirements with the project owners and backend developers.

## Security goals

- Protect the confidentiality, integrity, and availability of residents' and barangay staff's information.
- Collect and retain only information needed for an approved purpose.
- Ensure that each person and service can access only the records and operations they are authorized to use.
- Detect, investigate, and recover from security incidents without exposing additional personal information.

## Trust boundaries

- Treat browsers, frontend JavaScript, form fields, URL parameters, uploaded files, and client-provided role or identity claims as untrusted.
- Enforce authentication, validation, and authorization on the server for every protected request. A hidden button or page is not access control.
- Keep MySQL unavailable to public clients. Only the backend service should connect, using a restricted database account.
- Separate development, test, and production environments. Use synthetic data outside production.
- Treat administrators and maintenance tools as privileged access that must be restricted, authenticated, and logged.

## Minimum design principles

- Deny access by default; grant the minimum permissions required.
- Check authorization for each requested action and each specific record, not only when a page loads.
- Use parameterized SQL for values, context-appropriate output encoding, and explicit server-side validation.
- Fail safely: errors must not reveal secrets, database details, stack traces, or unnecessary personal data.
- Protect backups, exports, logs, and support workflows as sensitive data stores.
- Document decisions, owners, and unresolved risks. Obtain a security review before production use.

## Decisions to resolve

- What data categories and purposes are approved, and which are especially sensitive?
- Which staff roles and record-level access rules are required?
- What hosting, PHP framework/runtime, database driver, and deployment process will be used?
- What retention, correction, deletion, audit, backup, and incident-response requirements apply?
- Who approves the design and verifies the production controls?
