# BIMS — Front end (Barangay Southern Davao)

Responsive front end for the Barangay Information Management System, built from the *BIMS Structure & Flow Blueprint v3.0*. Plain HTML, CSS and JavaScript — no build step, so it drops straight into a JSP / Tomcat project.

## Run it
Open `index.html` in a browser (or serve the folder with any static server). Internet is needed for fonts, icons (Lucide) and charts (Chart.js), loaded from CDNs.

- **Staff side:** `login.html` → choose a role under **Preview as** → dashboard.
  Super Admin, Barangay Admin and Secretary go through the MFA screen (any 6 digits).
- **Super Admin** (city level) sees every barangay. Use the barangay picker in the top bar to view *All barangays* or open one barangay. All records and sensitive fields are visible to this role. Barangay-level roles (Barangay Admin, Secretary, Staff, Official) only ever see their own barangay.
- **Resident side:** `login.html?as=resident` → `portal.html`.
- The **role switcher** in the top bar previews each role's navigation and permissions; restricted fields show a lock.
- The **Online** chip in the top bar simulates offline mode (used by the Census encode form).
- **Ctrl/⌘ + K** opens global search.

## Pages ↔ blueprint modules
| Page | Module |
|---|---|
| `dashboard.html` | 1 Dashboard |
| `residents.html` | 2 Resident information |
| `voters.html` | 3 Voter registration information |
| `households.html` | 4 Household & family |
| `properties.html` | 5 Property, landlord & rental · 6 House type & condition |
| `businesses.html` | 7 Business & livelihood |
| `farmers.html` | 8 Farmer & agriculture |
| `census.html` | 9 Census |
| `life-events.html` | 10 Life events |
| `special-population.html` | 11 PWD & special population |
| `documents.html` | 12 Document management (+ certificate with QR) |
| `blotter.html` | 13 Incident & blotter |
| `portal.html`, `register.html` | 14 Resident portal |
| `reports.html` | 15 Reports & analytics |
| `users.html` | 16 User & access management |
| `audit.html` | 17 Security & access monitoring |
| `system.html` | 18 Monitoring · 19 Backup & recovery · 20 Offline sync |
| `verify.html` | QR document verification (public) |
| `index.html`, `login.html` | Public home and sign-in |

## Folder structure
```
assets/css/app.css        Design tokens + every component style (light & dark)
assets/js/data.js         SAMPLE data only — replace with API calls
assets/js/core.js         App shell, role permissions, table, modal, toast, forms, search, certificate
assets/js/pages/*.js      One script per page
*.html                    Page shells (each loads data.js → core.js → its page script)
```

## Notes for the backend team
- Every record carries a `barangay` field. The server must filter by the signed-in user's barangay for barangay-level accounts; only Super Admin accounts may query across barangays.
- Sample barangays, officials and staff names are invented for the demo.
- Field names in `data.js` follow the blueprint's database fields (resident, household, property, rental, business, farmer, census, life event, document, incident, user, audit).
- Swap each `BIMS.data.*` array for a `fetch()` to your servlet (e.g. `GET /api/residents`) and re-render. Forms already validate on the client; the server must validate again.
- Role rules live in `ROLES` inside `core.js`. They only hide UI — **enforce the same permissions on the server.**
- The QR code encodes only a verification URL (`/verify?ref=…`), never personal data.
- Colours (light & dark, defined as CSS variables at the top of `app.css`): navy `#1b3553`, steel blue `#2f6f91`, dusty teal `#7fb0c2`, cream `#f6efe3`, amber `#e9a23b`, rust `#c4532a`. The moon/sun button in the top bar switches theme (remembered per browser). Fonts: Instrument Sans (UI), Libre Caslon Text (certificates).
