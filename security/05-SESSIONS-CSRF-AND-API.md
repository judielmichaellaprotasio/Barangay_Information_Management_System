# Sessions, CSRF, and API

**Status:** Draft guidance; adapt to the selected PHP framework and authentication approach.

## Sessions and cookies

- Serve authenticated traffic only over HTTPS in production.
- Set session cookies `Secure`, `HttpOnly`, and an appropriate `SameSite` policy. Do not put session tokens in URLs or local storage.
- Regenerate the session identifier after authentication and privilege changes; expire sessions after an appropriate idle and absolute lifetime.
- Invalidate sessions on logout, password reset, account disablement, and other relevant security events.
- Keep session configuration server-side and protect session storage from other local users and services.

## CSRF

- For cookie-authenticated state-changing requests, use the framework's CSRF protection or a well-reviewed token pattern.
- Do not make state changes through GET requests.
- Use `SameSite` cookies as defense in depth, not as the only CSRF control.
- Validate request origin where appropriate, while retaining the primary CSRF control.

## API behavior

- Apply authentication, per-action authorization, record-level authorization, and validation to every endpoint.
- Allow only expected methods and content types. Set request and response size limits.
- Restrict cross-origin access to explicitly approved origins; do not combine credentialed requests with a wildcard origin.
- Return only fields needed by the caller. Use generic client errors and avoid revealing whether protected records exist when that distinction is unnecessary.
- Rate-limit sensitive or abuse-prone operations, including sign-in, recovery, public lookups, and exports.
- Use safe pagination and bounded query sizes. Avoid endpoints that allow bulk enumeration of resident information.

## Verification

- Test missing, invalid, expired, and revoked sessions.
- Test that state-changing cookie-authenticated requests without a valid CSRF token are rejected.
- Test cross-origin requests, unsupported methods, oversized bodies, and rate limits.
