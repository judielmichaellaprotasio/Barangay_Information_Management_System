# Authentication and authorization

**Status:** Draft guidance. Choose and review the actual identity and permission design before implementation.

## Authentication

- Authenticate users on the server. Do not accept a username, role, or signed-in state asserted only by frontend code or browser storage.
- Use individual accounts; prohibit shared staff credentials. Define a secure, verified account-recovery process.
- Store passwords only as strong password hashes using PHP's password APIs and a supported password-hashing algorithm. Never log or email passwords or PINs.
- No administrator should be able to view a user's password or password hash. Provide an authorized reset/recovery flow instead of revealing an existing credential.
- Require stronger protections for privileged accounts, such as multi-factor authentication where the chosen identity system supports it.
- Rate-limit sign-in and recovery attempts; monitor suspicious activity without exposing whether a sensitive account exists.
- The current foundation uses configurable account and source-address buckets with defaults of five failures in 15 minutes, followed by a 15-minute block. The project owner must review those defaults; they are not a substitute for provider-edge controls.
- Require re-authentication for high-risk actions where appropriate, and revoke sessions when accounts are disabled or credentials are reset.

## Authorization

- Enforce permissions on every server route and operation, including reads, updates, exports, downloads, and administrative actions.
- Deny by default. Check both the user's role and whether that user may access the specific requested record and fields.
- Derive the user's identity and permissions from the authenticated server-side session or trusted identity provider, never from request parameters.
- Apply field-level restrictions to sensitive fields and exports. Avoid returning data that the current task does not need.
- Re-check permission when an action is performed; do not rely on an earlier page-load check.

## Account and privilege lifecycle

- Define who may create, approve, change, disable, and review staff accounts and privileges.
- Remove access promptly when a staff member changes role or leaves.
- Review privileged accounts and permissions periodically; retain an audit trail for access and permission changes.
- Keep account-recovery and administrator procedures documented and tested.

## Acceptance checks

- Direct requests without a valid authenticated identity are denied.
- A user cannot read, change, export, or download another record merely by changing an identifier.
- Changing client-side role data, page links, or request fields never grants additional access.
- Disabled accounts and revoked sessions cannot continue to use protected operations.
