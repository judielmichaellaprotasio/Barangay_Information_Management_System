# Architecture and logical data dictionary

The application is a static, page-based browser frontend. `config.js` supplies deployment and Purok settings, and `data.js` supplies fictional seed records. `core.js` provides navigation, form and permission helpers. `staff-session.js` simulates personnel sessions. `resident-workflow.js` holds validation, decision and storage interfaces. `resident-directory.js` projects eligible residents and counts. `doc-flow.js` controls document intake and requirement displays. `record-sheets.js` and `workspace-ui.js` provide formal record and export projections. Use the relevant `assets/js/pages/` controller to locate each caller.

The workflow store and private access simulation use browser `sessionStorage`. UI preferences and some independent legacy features use `localStorage`. Browser history retains opaque intent IDs for receipt recovery. The included package ships no browser state. Replace client trust decisions and storage with authenticated service calls and authoritative database writes. The names below describe logical entities and familiar frontend fields. They leave physical table names, schema types and endpoint paths to the backend team.

| Logical entity | Fields, rules and relationships |
|---|---|
| Staff account and session | Account ID, role, status, authorized action grants and delegated scope. Keep contact identity, password verifier and session credentials separate. Check account state and current grants at every protected operation. |
| Resident | Permanent Resident ID, verified names, DOB, status, address, Purok, optional email and normalized mobile. Keep restricted demographic, health and program fields under explicit access control. Age is derived on the applicable calendar reference. Preserve aliases, provenance and prior verified values. |
| Household, family, dwelling and occupancy | Stable IDs. A household may have several families or unrelated members. Store dated household/family relationships, verified head, building/unit, dwelling/household occupancy, tenure and owner/contact/rental links. Keep current relationships separate from prior periods and pending claims. |
| Registration, update and member | Reference, trusted submission time, type, idempotent intent, stable `draftMemberId`, original member answers and subject, submitter and contact person. `source.updateProposal` conveys categories, scoped proposed values and explicit clears. A review can link to a verified Resident ID. Original source and per-member outcomes remain traceable. |
| Evidence and decision | Request and member or household owner, purpose, type, availability, optional protected attachment and verification status. Record verification method, actor, decision scope, reason, relevant before/proposed/approved values, revision, history and applicant-facing instructions separately from internal findings. |
| Life event and business | Life event, subject Resident ID, dates and status, evidence, history and attributable outcome. Business ID, status, verified owner or reported declaration, address and linked history. Account for accepted business-to-document checks without changing permanent resident identity. |
| Census cycle and snapshot | Cycle ID/year, channel windows, reference date, member/household inclusion and assignments, revision, immutable finalized projection and source references. Historical records retain recorded date, age and housing data. |
| Migration batch and source row | Batch, mapping profile and version, sheet, row key, original row, source kind, source record ID/reference, source year/effective date and optional relationship references. Distinguish authoritative timestamp, date-only source value and intake metadata. |
| Barangay document and tracking | Request ID/reference, independently verified parties, type/requirement version, lifecycle events, evidence, control number, immutable issue snapshot, payment/exemption and release. Track private credential version, expiry and recovery separately. |
| Audit event | Authority, actor, time, record and scope, decision/reason, relevant change and revision, originating request and outcome. Minimize sensitive detail in ordinary audit views and protect detailed history independently. |

## Approved Purok identifiers

Preserve the exact IDs and labels from `config.js`. Normalize allowed textual aliases to these IDs without reconstructing unknown values.

| ID | Label | ID | Label |
|---|---|---|---|
| PRK1 | Purok 1 | PRK5D | Purok 5D |
| PRK2 | Purok 2 | PRK6 | Purok 6 |
| PRK3 | Purok 3 | PRK7 | Purok 7 |
| PRK3A | Purok 3A | PRK7A | Purok 7A |
| PRK4 | Purok 4 | PRK7B | Purok 7B |
| PRK4A | Purok 4A | PRK8 | Purok 8 |
| PRK5 | Purok 5 | PRK8A | Purok 8A |
| PRK5A | Purok 5A | PRK9 | Purok 9 |
| PRK5B | Purok 5B | PRK10 | Purok 10 |
| PRK5C | Purok 5C | | |
