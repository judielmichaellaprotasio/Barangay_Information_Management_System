# Front-end changes for Rev03 (Judiel)

These changes are based on *BIMS_Judiel_Assignments (Rev03)* and *BIMS Updates and Tasking*.

They were made on this front-end build (the one with `register.html`, `portal.html`, and so on). They were **not** made on Nykko's CHG-015 ZIP, which wasn't available. Before merging, compare these changes against his build file by file. Don't replace his files wholesale.

All data is fictional. Pages that work without a server say so on screen.

## Changed and new files

| File | Change |
|---|---|
| `register.html`, `assets/js/pages/register.js` | Rebuilt as the **household information form** (details below) |
| `track-request.html`, `assets/js/pages/track-request.js` | **New** public tracker that takes a reference number and a private code (J-06A) |
| `assets/js/pages/documents.js` | Full status flow: preparation, pickup, payment and release, plus reasons, history and draft preview (J-06) |
| `assets/js/data.js` | 19 puroks (PRK1–PRK10), household no. per purok, document status history, tracking codes, payment, pickup |
| `assets/js/pages/dashboard.js` | Monthly **Documents released** count by release date, with month switcher (J-02 / J-F1) |
| `assets/js/pages/households.js` | Household no. per purok, auto-filled when a purok is picked; 19-purok count tiles; extended-family relationships |
| `assets/js/pages/system.js` | Backup settings proposal, simulated manual backup, history with checksum, restore request with independent approval, activity log (J-08B) |
| `assets/js/pages/reports.js` | **Median age fix (J-F2)**: 20 and 40 now give 30; missing ages skipped; empty list shows "not available". Wording changed from "Issued" to "Released" |
| `assets/js/pages/portal.js` | New status flow, tracking code, link to the public tracker; no public download of official documents |
| `assets/js/pages/verify.js`, `index.js`, `residents.js` | Released status, a Track link on the home page, document history on the resident profile |
| `assets/js/core.js` | Back button on every staff page; fixed the form check for dropdowns (see below); option groups in dropdowns; DRAFT watermark; new status colours |
| `assets/css/app.css` | Styles for all of the above |
| `scripts/build_pages.py` | Adds `track-request` and renames the form page |

## Census Form 2027 report (added after review)

**Reports → Census form** reproduces the barangay's paper format (Census Form 2027, Brgy. So. Davao, Purok ___).

- **Member table:** Last, First and Middle name; Birth date; Age; Sex; Civil status; Religion; Educational attainment; Occupation; PhilHealth no.; 4Ps Yes/No; IP; Cellphone #; Tribe; Senior citizen #; Health status.
- **Rows:** F. Head, Wife (or Husband), Child 1–8, then Others/Relatives.
- **Household items:** garbage disposal, toilet, type of house, house status, drinking water, drainage, family planning, 4Ps #, IPs #, NHTS.
- **Output:** print or PDF (A4 landscape), for one household or a whole purok. Each print or export is written to the audit log.
- **Access:** Secretary and Barangay Admin only, because the form shows names, religion, tribe and health status.

**Every census form field can be filled in on the household form.** That includes each member's cellphone ("None" allowed), the household's 4Ps status with household ID, IP household status with certificate no., and NHTS. A submitted form is saved as a household plus its residents, all pending verification, so it appears in the Census form report right away (prototype: stored in this browser).
The household form now also asks for these items: house and sanitation questions and NHTS for the household; religion, PhilHealth no. and health status for each member. The sample data includes them too.

## Personnel-only system: no resident accounts or sign-in (added after review)

Residents never sign in and have no accounts. They only use public forms:

| Page | What residents do |
|---|---|
| `request.html` (**new**) | Request a document with no account: details as on their ID, document and purpose, photo of a valid ID. They get a **reference number and a private tracking code**. |
| `register.html` | Fill up the household information form (no account step). When signed-in personnel open it, the same form shows inside the staff layout for encoding at the hall or during the census. |
| `track-request.html` | Track a request with the reference number and code. |

**Removed:**
- `portal.html` and `portal.js` (the resident portal).
- The Resident tab on the sign-in page; the sign-in page is now for personnel and officials only.
- Resident portal account and temporary-password features.
- Every resident sign-in link on the home page, footer and help chat.

**Document requests:** online requests arrive unlinked. During review, personnel link the request to the resident record. Likely matches by name and birth date are suggested, or they can search all residents. **Approval is blocked until the request is linked.** The link is written to the status history and shows on the resident's profile. A request never creates a resident record.

## Purok filter drives the summary cards (added after review)

On Residents, Voters, Households, Properties, Businesses, Farmers, PWD & special groups, Life events, Incidents and Document requests, choosing a purok (or another filter) updates the summary cards and the tab or pipeline counts to that scope. Choosing "all" shows every record again.

A Purok filter was added where it was missing: Businesses, Farmers, Life events, Incidents and Document requests. The shared table in `core.js` now reports its filtered scope through a new `onScope` option.

## Form changes (from "Updates and tasking")

- **Landmark** (required) and **1–4 house photos** (required)
- **Total household annual income** (required)
- **Household no.**: if the household already has one, typing it is required. Otherwise the form shows the next number for the purok.
- **Window for each family member**, with name, birth date and place, sex, civil status, education and occupation
- **Relationship dropdown grouped** into Immediate family, Extended family and Not related. Also asks which family the member belongs to, so more than one family can live in the house.
- **National ID for every member**: the PCN plus photos of the front and back. Children without an ID need a PSA birth certificate instead.
- **4Ps, IP, PWD and Senior (60+)**: the ID or reference number is **required**, and uploading the document is **optional**.
- **Supporting documents at the end**, with examples: electricity or water bill, ID with address, lease, barangay certificate. At least one proof of residence is required.
- Every field is required, except the voluntary information (gender identity, religion). That stays optional because of the Data Privacy Act.
- **After submitting:** *Download PDF copy* and *Print form*. National ID numbers are partly hidden on the copy.

## Status contract used (agree with Nykko before merging)

`Submitted → Under Review → Approved → Preparing Document → Ready for Pickup → Released`, plus `Needs Correction`, `Rejected` and `Cancelled`. Each of those three needs a reason, and the date is recorded.

- **Approved does not mean ready.**
- **Release requires:** status Ready for Pickup, an in-person ID check, and payment recorded as Paid (with receipt no.) or Exempt (with reason).
- Releasing twice, or releasing from Approved, is blocked.
- The monthly count goes up once, on the release date.

## Manual test results (fictional data)

| Task | Result |
|---|---|
| J-01 | Tracker link on the home page and footer; Back button on pages — PASS |
| J-02 | Released count follows the release date; earlier month and empty month checked; year boundary checked — PASS. 19 puroks shown on Households — PASS |
| J-03 / J-04 / J-05 | Not reworked in this pass (verify on the merged build) — CHECK |
| J-06 | Request → track → review → approve → prepare → ready → payment → release → profile history → count — PASS. Also checked: wrong code (generic message), reason required, unpaid fee blocks release, double release blocked — PASS |
| J-07 | Median: 20 and 40 = 30; odd count; empty; missing values — PASS |
| J-08B | Manual backup (success, failure, checksum failure), restore needs a reason, requester can't approve own restore, Staff can't open System — PASS. **Actual restore — BLOCKED (needs backend)** |
| Fill-up form | All steps, required checks, member window, uploads, PDF — PASS on desktop and phone |

## Backend required

- **Sign-in and permissions:** real login and sessions; every protected page and action checked on the server.
- **Tracking codes:** generated, hashed and stored on the server, with real rate limiting.
- **Uploads:** stored securely, size and type checked, scanned.
- **Document workflow:** status changes, history and the payment record kept as transactions; double release blocked on the server too.
- **Backups:** real encrypted backups, scheduler, checksums, isolated restore and audit integrity (M3/M4).
- **Policy decisions for the barangay:** fees, signers, templates, numbering and the backup policy.

## Branding (added after review)

- **Logo:** the official seal of Barangay Southern Davao replaces the old placeholder everywhere: headers, sidebar, sign-in page, loading screen, help chat, browser tab icon, home-screen icons, certificate PDFs, report PDFs and household form PDFs. The files are in `assets/img/seal-*.png`, and `assets/js/seal-data.js` holds the copy used for PDFs.
- **Colours:** the palette changed from navy and steel blue to the seal's greens (deep green, leaf green and mint) for both light and dark mode. Cream, amber and rust stay as accents.
