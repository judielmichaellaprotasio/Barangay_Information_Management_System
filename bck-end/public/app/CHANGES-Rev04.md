# Rev04 — CHG-017B functional baseline + Judiel's design (for Nykko and the team)

The team's CHG-017B project files are the functional baseline. Every module, workflow,
validation rule, permission and print/export from that package is kept as is. Judiel's
visual design and assigned front-end work were applied on top.

## Kept from the baseline (unchanged behaviour)
- All 24 pages and modules: Resident Records, Submissions, Duplicate Review, Life Events,
  Households, Families, Dwellings & Occupancy, Puroks, Businesses, Census (cycles, encoding,
  review, snapshots, revisions), Documents review, Reports, Record Migration (CSV/XLSX),
  Users & Permissions, Audit Logs, System readiness, public registration and verification.
- `resident-workflow.js`, `resident-directory.js`, `workspace-ui.js`, `config.js`,
  `staff-session.js` session checks (idle timeout, logout, redirects), roles and permissions,
  restricted-field rules, custom dropdown accessibility, table state and multi-purok filters.

## Design applied (Judiel)
- Green palette and official seal everywhere (header, sidebar, loader, favicon, PDFs).
- Dark mode palette, gradients, stat card accents; contrast checked on all pages in both themes.
- Settings drawer with profile photo (upload, crop, camera), appearance, text size, motion.
- Dashboard: time-based greeting (Asia/Manila), live clock, avatar, Documents released per month.
- Browser tab title "Barangay Information Management System"; Back button on staff pages.
- Public header: Track a request, Personnel sign in, Submit information.

## Functions added or changed
| Area | Change | Files |
|---|---|---|
| Sign in | Role chips + any email/password start the baseline test session (any host). Matching seed accounts must use their own role. MFA step for privileged roles. | `pages/login.js`, `staff-session.js` |
| Documents (J-06) | Statuses Approved → Preparing Document → Ready for Pickup → Released. Pickup date and note; release needs ID check and Paid (OR no.) or Exempt (reason); double release blocked; reasons required for Needs Correction / Rejected / Cancelled; stale-state guard; dated history; walk-in requests show their tracking code. Purok multi-filter and "Not yet paid" queue. | `pages/documents.js`, `doc-flow.js`, `data.js` |
| Public request | Private tracking code, fee/requirements notice, confirmation with print and Track button. | `pages/request-document.js` |
| Public tracking | New page: reference + code, stepper, per-status guidance, generic not-found message, 5 tries then 60 s wait. | `track-request.html`, `pages/track-request.js` |
| Reports | Census Form 2027 tab (paper layout, print, landscape PDF, audit-logged). | `pages/reports.js` |
| Dashboard (J-02) | Documents released counted by release date, per month. | `pages/dashboard.js` |
| Seed data | Document seed records follow the new flow (history, codes, payment, pickup). | `data.js` |

## Not real yet (backend)
Sign-in, permissions, tracking codes, rate limits, payments and storage are browser-only
simulations. The backend must enforce them. Office address and hours stay blank in
`config.js` until the barangay confirms them.

## Rev04 follow-up
- Home page scroll animations restored on the baseline layout: sections fade and slide in,
  hero text and sun parallax, scroll progress bar, title underlines (off with reduced motion).
- Purok filter drives the summary cards: choosing a purok (or several) recounts the cards and
  status tab counts and shows "Showing PRK… only". Applies to Resident Records, Households,
  Dwellings & Occupancy, Resident Submissions, Documents and Census visits (Businesses and
  Reports already did this). Shared hook: `X.table({ onScope(rows, puroks) })` in core.js.
- Layout pass: no overlapping or clipped components on any page, dialog or drawer at
  1366, 1024, 768 and 390 px (scripts/layout.py). Dashboard special-population cards are a
  2×2 grid, chart legends and long labels wrap, Recent activity has an empty state, list
  rows keep badges from squeezing text, and the Census form header wraps cleanly on phones.
- NHTS / Listahanan removed everywhere: household and registration forms, Census encoding, submission and housing review, Resident Directory category and Census Form 2027.
- Home page: "How resident information is reviewed" uses the animated timeline (line fills on scroll, steps light up; vertical on phones). Brand name shown on small phones; chat "Need help?" bubble shows once per tab and leaves on scroll or after 7 s.
- Home page: "Request a barangay document" section with its own timeline (fill up form → track → staff review and prepare → claim in person), clickable document cards, Request/Track buttons; Request a document in the hero and header. Loading screen shows the full address: Barangay Southern Davao, Panabo City, Davao del Norte 8105.
- Registration form: the fictional National ID sample (PCN, ID photo, "Get fictional National ID sample") and the Optional identity preview now show on any host, not only localhost, so the live preview and GitHub Pages show the full form like the local copy. Sensitive identity collection stays off unless config.js enables it.
