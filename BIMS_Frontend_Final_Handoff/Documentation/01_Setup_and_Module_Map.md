# Setup and module map

BIMS supports account-free public intake and status tracking, authorized personnel operations, Census history and barangay documents. Residents can register, propose an update or request a certificate. Staff review pending work and manage verified records under independent permissions.

## Run locally

1. Extract the ZIP. From the package root run `python -m http.server 8000 --bind 127.0.0.1 --directory BIMS-frontend/bims` with Python 3, or point an equivalent static HTTP server at the same application folder.
2. Open `http://127.0.0.1:8000/index.html` in current Chrome or Edge with browser storage enabled. No build, database, package installation or production service is required. Start with a fresh browser profile and use fictional data only.
3. For a prototype staff review, open `staff-test.html` on loopback and choose an available fictional person and role. Keep a linked intake and staff review in the same tab. Public residents need no account. The production login integration must replace all prototype sign-in and role preview behavior.

HTML pages are entry points. `assets/js/pages/` contains route controllers. Shared scripts, CSS, seal, icons and other assets are in `assets/`. Keep `migration-template.csv` and `manifest.webmanifest` at the application root. Public settings are in `assets/js/config.js`. Keep secrets and real records out of configuration. The maintained source references Google Fonts, Lucide 0.468.0, Chart.js 4.4.9 and jsPDF 2.5.1. If external resources fail to load, fonts fall back, while icons, charts or PDF downloads may be unavailable. Native Print is a separate output action. Browser CSV and supported XLSX reading use built-in platform APIs.

## Route inventory

| Area | HTML entries |
|---|---|
| Public services | `index.html`, `register.html`, `request-document.html`, `track-request.html` |
| Personnel access | `login.html`, `staff-test.html` for fictional loopback review |
| Personnel workspaces | `dashboard.html`, `submissions.html`, `duplicates.html`, `residents.html` for Records and Directory, `census.html`, `migration.html`, `life-events.html`, `households.html`, `families.html`, `properties.html`, `puroks.html`, `businesses.html`, `reports.html`, `documents.html`, `audit.html`, `users.html`, `system.html` |
| Compatibility | `request.html` redirects to document intake. `verify.html` provides office guidance for retired online verification. |
| Controlled unavailable routes | `blotter.html`, `farmers.html`, `voters.html`, `special-population.html`, `portal.html` |

Keep old addresses and independent legacy storage intact until a separately approved migration or retirement decision. Keep Blotter, NHTS and retired QR verification outside active functionality. The maintained public tracker and request bookmark remain available.
