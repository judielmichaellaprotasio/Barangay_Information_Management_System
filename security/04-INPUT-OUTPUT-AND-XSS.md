# Input, output, and XSS

**Status:** Draft guidance for the future backend and frontend integration.

## Server-side input handling

- Treat every request value as untrusted, including query parameters, JSON, form fields, headers, cookies, and uploaded files.
- Validate on the server against the expected type, length, format, range, and allowlist for that field. Reject invalid or unexpected input explicitly.
- Normalize only when the field's rules call for it. Do not silently transform values in ways that change their meaning.
- Apply request-size and upload limits. Validate uploaded content on the server; do not trust a filename or browser-supplied content type.
- Validate again at each trust boundary. Browser validation improves usability but is not a security control.

## Safe output

- Encode data for the exact output context: HTML text, HTML attribute, URL, or JavaScript contexts require different handling.
- Prefer safe DOM APIs such as `textContent` for plain text. Avoid putting untrusted strings into `innerHTML`, inline event handlers, or executable script.
- If rich HTML is a genuine requirement, use a maintained allowlist sanitizer and review its configuration.
- Keep data separate from templates and SQL. Validation alone does not make a string safe to render.

## XSS defense in depth

- Fix the unsafe data flow that permits an attacker-controlled value to execute; hiding or minifying a frontend file does not prevent XSS.
- Deploy a restrictive Content Security Policy suited to the application, preferably using nonces or hashes rather than broad `unsafe-inline` allowances. Test it before enforcing changes that may break the app.
- Use other appropriate browser security headers, but do not treat headers as a substitute for safe rendering.
- Do not place secrets or authorization decisions in frontend JavaScript. Assume delivered HTML, scripts, and API responses can be inspected.

## Verification

- Test harmless synthetic strings containing markup characters in every relevant field and rendering path.
- Verify stored values remain inert when viewed by other users, in staff pages, reports, print views, and exports.
- Review DOM insertion points and any third-party rendering library before production use.
