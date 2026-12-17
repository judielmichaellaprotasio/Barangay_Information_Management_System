# Security test plan

**Status:** Draft checklist. Run only against systems and test data the project team is authorized to use.

Use synthetic records and non-production credentials. Record the test environment, expected behavior, result, and any follow-up issue. Do not include real personal information, secrets, or exploitable payloads in the report.

## Before production

- [ ] Anonymous requests cannot access protected pages, APIs, records, exports, or downloads.
- [ ] Users cannot access or change records or fields outside their assigned permissions, including by changing request identifiers or client-side state.
- [ ] Disabled accounts, expired sessions, and revoked sessions lose access.
- [ ] Password handling, account recovery, privileged-account protections, and login throttling are reviewed.
- [ ] Failed sign-in limits work across source/account buckets, and security events contain no passwords, full emails, session tokens, or record contents.
- [ ] Logs are access-controlled, retained for an approved period, and forwarded to the chosen provider's protected log service before production.
- [ ] SQL operations use parameterized values; invalid input is rejected; schema constraints are reviewed.
- [ ] Harmless synthetic XSS test strings display as inert text in every relevant view, report, print, and export.
- [ ] Cookie-authenticated state changes enforce CSRF protection; GET requests do not change state.
- [ ] API CORS policy, request-size limits, pagination bounds, and rate limits are verified.
- [ ] Production responses do not disclose secrets, SQL details, stack traces, or unnecessary personal information.
- [ ] Secrets are absent from frontend responses, committed files, logs, and error pages.
- [ ] HTTPS, security headers, database network restrictions, and least-privilege database permissions are checked.
- [ ] Logs avoid secrets and excessive personal data and are access-controlled.
- [ ] Backup access, retention, encryption/key handling, and a restore test are verified.
- [ ] Data retention, deletion, correction, exports, incident response, and responsible owners are documented.

## Release gate

Do not put real resident information into the system until the required controls are implemented, the checklist results are reviewed, open risks have owners and explicit approval, and the responsible project/security stakeholders authorize production use. This checklist is not itself a security audit or legal approval.
