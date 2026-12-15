# BIMS — Front end (Barangay Southern Davao)

Responsive front end for the Barangay Information Management System, built from the *BIMS Structure & Flow Blueprint v3.0*. Plain HTML, CSS and JavaScript — no build step, so it drops straight into a JSP / Tomcat project.

## Run it
Open `index.html` in a browser (or serve the folder with any static server). Internet is needed for fonts, icons (Lucide) and charts (Chart.js), loaded from CDNs.

- **Staff side:** open `login.html`, choose a role under **Sign in as**, then type any email and any password. The role you choose decides which pages and actions you get, and the dashboard shows your name (taken from the email) and role. Barangay Admin and Secretary also see the 6-digit verification step; any 6 digits work. If you use one of the sample emails below, that account's real name is shown instead:
  - Barangay Admin — `admin@southerndavao.gov.ph` (asks for a 6-digit code; any 6 digits)
  - Secretary — `secretary@southerndavao.gov.ph` (asks for a 6-digit code)
  - Staff — `r.cabahug@southerndavao.gov.ph`
  - Official — `captain@southerndavao.gov.ph`
  - Locked / deactivated examples — `l.ybanez@…`, `p.navarro@…`
  Opening a staff page while signed out goes to the sign-in page.
- The system serves **Barangay Southern Davao only**. The highest role is **Barangay Admin**; there is no city-level or multi-barangay account.
- **Resident side (no accounts, no sign-in):** `request.html` (request a document), `register.html` (household form) and `track-request.html` (track with reference number + private code). Only barangay personnel sign in.
- The top bar shows who is signed in and their role. Each role only sees its own menu; restricted fields show a lock.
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
| `request.html`, `register.html`, `track-request.html` | 14 Public forms for residents — request a document, household form, tracking (no resident accounts) |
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
- Every record carries a `barangay` field (always "Southern Davao"), so the database can support more barangays later if ever needed.
- Sample barangays, officials and staff names are invented for the demo.
- Field names in `data.js` follow the blueprint's database fields (resident, household, property, rental, business, farmer, census, life event, document, incident, user, audit).
- Swap each `BIMS.data.*` array for a `fetch()` to your servlet (e.g. `GET /api/residents`) and re-render. Forms already validate on the client; the server must validate again.
- Role rules live in `ROLES` inside `core.js`. They only hide UI — **enforce the same permissions on the server.**
- The QR code encodes only a verification URL (`/verify?ref=…`), never personal data.
- Colours (light & dark, defined as CSS variables at the top of `app.css`): navy `#1b3553`, steel blue `#2f6f91`, dusty teal `#7fb0c2`, cream `#f6efe3`, amber `#e9a23b`, rust `#c4532a`. The moon/sun button in the top bar switches theme (remembered per browser). Fonts: Instrument Sans (UI), Libre Caslon Text (certificates).

## Profile photo camera

**Settings → Profile → Take a photo** opens the device camera with a live preview. You can switch between the front and back camera, then capture, retake, or use the photo, and crop it before it is saved. Browsers only allow the camera on **HTTPS** or **localhost**, and only after the user allows camera access. When the server is set up, serve BIMS over HTTPS (for example, Tomcat with an SSL certificate). On phones where a live camera isn't available, the button opens the phone's own camera app instead.

See **CHANGES-Rev03.md** for the Rev03 front-end updates, test results and the backend-required list.
