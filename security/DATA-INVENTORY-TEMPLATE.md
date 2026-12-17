# Data inventory template

**Status:** Fill in with the project owner before adding fields to a database or API. Do not use real resident values in this document.

Copy the row for each proposed field. Use field descriptions and categories only—never example names, IDs, addresses, PINs, passwords, or real record values.

| Entity / record | Proposed field name | Purpose / necessity | Data category | Required? | Source | Roles that may access | Validation / allowed values | Retention / deletion | Appears in exports or logs? | Additional protection / decision |
|---|---|---|---|---|---|---|---|---|---|---|
| `[entity]` | `[field_name]` | `[why it is needed]` | `[public / personal / sensitive / credential / other]` | `[yes / no]` | `[source]` | `[role names]` | `[rules]` | `[period and method]` | `[decision]` |

## Review questions

- Is each field necessary for an approved barangay process? Can the purpose be met with less or less-sensitive information?
- Who can view, change, export, correct, or delete it? Does access need to be limited by record or field?
- Is the field exposed in public pages, reports, search results, print views, URLs, browser storage, logs, or backups?
- How will it be validated, encoded when displayed, retained, corrected, and securely removed?
- Is a legal, policy, or records-management decision required before collection?

## Decision record

- **Reviewed by:** `[role/name - fill in during review]`
- **Date:** `[date]`
- **Approved purpose:** `[purpose]`
- **Unresolved questions:** `[questions]`

Do not treat this blank template as approval to collect any category of personal information.
