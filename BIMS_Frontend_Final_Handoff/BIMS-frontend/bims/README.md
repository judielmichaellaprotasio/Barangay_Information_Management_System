# Barangay Information Management System (BIMS)

## Project overview

BIMS is a frontend prototype for Barangay Southern Davao, Panabo City. It supports fictional resident intake and review, Census management, community records, document requests and authorized record outputs. This package contains the accepted CHG-017B functional baseline for frontend integration.

## System requirements

- Modern Chrome or Edge with browser storage enabled.
- Visual Studio Code with Live Server, or another editor and local HTTP server.
- Internet access for externally loaded fonts, icons, charts and PDF generation.

## Getting started

1. Extract the ZIP to a new folder and open the included `BIMS` folder in your editor.
2. Open `index.html` with Live Server, or serve the folder with an equivalent HTTP server. Use the localhost or 127.0.0.1 address and port shown by your server.
3. Choose **Submit information** for a fictional individual registration, household registration or information update. Save the pending registration reference and use the available view, print or PDF action.
4. In the same tab, return to the homepage and choose **Personnel sign in**. Pick a role (for example Barangay Admin), type any email and password, and sign in. Admin, System Administrator and Secretary get a prototype verification step: any 6 digits work. **Local staff testing** (`staff-test.html`) still works for choosing an individual fictional account.
5. Use the staff sidebar to open administrative modules. Links and actions depend on the selected simulated role.

## Application folder structure

| Path | Purpose |
| --- | --- |
| `*.html` | Public and staff pages. Start at `index.html`. |
| `assets/css/` | Shared screen, responsive and print styles. |
| `assets/img/` | Browser and device icons. |
| `assets/js/` | Shared configuration, fictional data, interface, forms, sessions and workflows. |
| `assets/js/pages/` | Page-specific scripts. |
| `migration-template.csv` | Header-only template linked from Record Migration. |
| `manifest.webmanifest` | App metadata and icon references. Offline caching requires separate work. |

The shared scripts include `config.js` for barangay and purok settings, `data.js` for fictional seed records, `core.js` and `staff-session.js` for the interface and demo session, `resident-workflow.js` and `resident-directory.js` for record behavior, and `workspace-ui.js` for forms and print/export helpers.

## Available functionality

- Public registration and updates, resident submissions and duplicate review, and resident records and profiles.
- Independent Census collection controls, dated snapshots, historical revisions, and Resident Directory.
- Household and family management, dwellings and occupancy, Business Registry, CSV and supported XLSX migration, Life Events and Deceased Residents Registry.
- Online and walk-in document requests use one provisional catalog and request workflow. Staff verify the applicable requirements, approve, prepare a marked sample, record simulated issuance, verify the claimant and record release. A request reference is separate from its Private Access PIN and the simulated document control number. Supported older tracking codes remain available through `track-request.html`.
- Existing personnel permissions govern sample View, Print, PDF, reprint, invalidation, manual control-number lookup and document reporting. Online verification bookmarks show office guidance. Official document wording, fees, eligibility and release policy still require barangay approval.
- Census Form 2027 tab in Reports: one page per household in the paper census layout, with print and landscape PDF, built from baseline resident, household and occupancy records. Restricted fields follow the baseline permissions and every output is logged.
- Dashboard and Reports, simulated user permissions and account states, audit and settings.
- Authorized individual and collective previews, browser print and PDF exports, including current-page and all-matching results where provided.

## Fictional demonstration and testing

Use the built-in fictional seed records and fictional entries. Begin with fresh browser storage. Keep linked registration and staff review in the same tab, as workflow records are temporary and browser-local. Use only the provided fictional supporting samples. National ID preview values are transient. The fictional attachment follows the existing member evidence workflow. Theme changes preserve an active draft.

These loopback testing routes and simulated accounts are for frontend collaboration. They must never serve as production authentication. Do not enter actual resident, health, Census, identity, contact, document or migration data.

## Runtime dependencies

| Dependency | Use and offline effect |
| --- | --- |
| Instrument Sans and Libre Caslon Text via Google Fonts | Falls back to system sans-serif and Georgia or serif fonts. |
| Lucide 0.468.0 | Some icons may be missing when the library cannot load. |
| Chart.js 4.4.9 | Dashboard and Reports canvas charts and report chart capture. |
| jsPDF 2.5.1 | Actual PDF downloads. Native print for local record views is a separate action. |

CSV and supported unencrypted XLSX migration run in the browser. XLSX uses browser decompression and XML APIs. Internet-free browsing with a local HTTP server does not provide production offline synchronization.

## Current limitations

Production PHP and MySQL, secure sign-in and server-side authorization, actual National ID collection, secure uploads and storage, secure public tracking, and authentic issuance are pending. Supporting documents are fictional. Some features rely on external resources. Official barangay policies and final frontend design integration still require review.

## Collaboration guidelines

Judiel owns the final visual design and the remaining assigned frontend functionality. Use this verified functional baseline and retain equivalent behavior for approved validation, identifiers, permissions, history, filters, accessibility, privacy and print/export actions. See the separate Judiel Rev04 assignment guideline for responsibilities, exact paths and acceptance checks.


## Visual design and Judiel's integration (Rev04)

This package keeps the CHG-017B functions above and applies Judiel's final visual design on top:

- Green palette with the official Barangay Southern Davao seal (`assets/img/seal-*.png`, `assets/js/seal-data.js` for PDFs), richer dark mode and the existing animations.
- Settings drawer (gear in the top bar): profile name, nickname, photo upload/crop/camera, appearance, text size, reduced motion, password form (prototype only, nothing stored).
- Dashboard greeting that follows the time in the Philippines (Magandang umaga / hapon / gabi), live clock, profile photo, and Documents released per month (counted by release date).
- Browser tab always reads "Barangay Information Management System".
- Back button on staff pages.

Prototype sign-in: `staff-session.js` now allows a test session on any host (local server, GitHub Pages, preview) so reviewers can open staff pages. It remains a browser-only test session, never authentication. See `CHANGES-Rev04.md` for the full list.
