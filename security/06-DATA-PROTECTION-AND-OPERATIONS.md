# Data protection and operations

**Status:** Draft guidance. Hosting, legal obligations, retention periods, and operational owners are still to be decided.

## Secrets and configuration

- Keep database credentials, signing keys, API keys, and other secrets on the server in a deployment secret store or protected environment configuration.
- Never put real secrets, PINs, passwords, tokens, or private keys in Markdown, frontend assets, source control, screenshots, issue trackers, or logs.
- If a configuration example is needed, use obviously fake placeholders in `.env.example`; exclude actual `.env` files from source control and deny web access to them.
- Rotate exposed or suspected-compromised secrets and invalidate dependent sessions or credentials.

## Personal information

- Collect and return only the minimum fields needed for an approved task.
- Define access, correction, retention, deletion, and export procedures with the responsible barangay owner and applicable legal/policy reviewers.
- Avoid placing personal information in URLs, analytics, client-side persistent storage, error messages, or debug logs.
- Restrict access to production data and use synthetic data for development, demos, and tests.

## Logs and audit trails

- Log security-relevant events such as authentication outcomes, permission changes, sensitive exports, and administrative changes.
- Exclude passwords, PINs, session tokens, and unnecessary full record contents. Mask or minimize identifiers where feasible.
- Restrict log access, protect logs from tampering, set retention periods, and monitor for suspicious access.
- Keep audit records separate from application-controlled data where the hosting design supports it.

## Backups and recovery

- Encrypt backups and restrict access to the backup and encryption keys.
- Define backup frequency, retention, recovery objectives, and who can restore data.
- Test restoration and ensure restored data retains the required access controls.
- Protect exports and temporary files to the same standard as the source database; remove them when no longer needed.

## Production operations

- Keep development, test, and production credentials and data separate.
- Disable debug mode and detailed error output in production; apply least-privilege service and file permissions.
- Patch supported PHP, MySQL, frameworks, and dependencies through a reviewed process.
- Document security contacts, incident escalation, containment, recovery, and any required notification process before production.
- Review access and operational controls periodically and after material architecture changes.
