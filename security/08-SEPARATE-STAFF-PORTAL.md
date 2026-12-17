# Separate staff portal architecture

**Status:** Proposed architecture for review; deployment domains, identity provider, and API contract are not decided.

## Intended separation

- Keep the current BIMS frontend and its simulated admin module intact for demonstration.
- Deploy the future public/resident website and staff portal as separate applications. The new staff portal source is in `staff-portal/`; only its `public/` directory should be web-accessible.
- Have each application communicate with a backend over HTTPS. The backend, not either browser UI, is authoritative for identity, authorization, validation, and data access.
- Do not expose MySQL to either browser or to the public internet. Only the backend service connects to it with a restricted database account.

## The "bridge"

The bridge should be a backend/API contract, not frontend-to-frontend trust:

1. A staff member signs in through the staff portal.
2. The server verifies the account and creates a protected staff session.
3. Staff pages send requests to the backend; the backend verifies the session and checks permissions on every operation and record.
4. The public website uses only public/resident workflows and receives only the data its caller is authorized to see.

Do not pass credentials or session tokens in URLs, share browser local storage between applications, or trust a role supplied by the frontend. Do not add permissive cross-origin headers. Define exact origins and an authentication flow before implementing browser-to-API calls.

## Discovery is not access control

A separate or hard-to-guess portal URL may reduce casual discovery but must be assumed discoverable. Require authentication, server-side authorization, rate limiting, monitoring, and secure deployment regardless of the URL. VPN or network restrictions may be an additional control where operationally suitable.

Using separate origins can help isolate browser code, but only when sessions and token handling are designed carefully. Avoid broad-domain cookies, configure cookies and CSRF controls deliberately, and do not assume origin separation alone prevents XSS or cross-site request risks.

## Decisions before public-site integration

- Production origins for the public site, staff portal, and API.
- Whether identity is managed by this backend or an approved identity provider.
- Session/token design, cookie scope, CSRF approach, and exact CORS allowlist.
- Public and staff API routes, fields returned, role/record permissions, and audit requirements.
- Whether the staff portal must be reachable only from a managed network or VPN.
