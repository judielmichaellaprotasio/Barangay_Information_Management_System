# Census and record migration

## Census lifecycle

Maintain a separate cycle ID, year, reference date, channel windows, assignments and recorded outcomes. Validate who can encode, verify, assign, finalize, archive, reopen or correct. Recheck current revision, channel state and permissions at commit. Current Population reports use eligible verified records according to their policy. Historical Census must use the selected finalized reference-date snapshot. Public requests, later deaths, moves, edits and imports must never retroactively alter finalized data.

Finalize household/member inclusion, dwelling/facilities, Purok, ages and relevant source information transactionally. Preserve every finalized revision and its reference date. Authorized corrections append a revision with attribution, comparison and reason. Keep older revisions readable for reporting and historical output. Current changes and a Census reference-date correction have separate validation and permissions. Distinguish Purok and search/filter scope, page-level exports and all-matching exports. Keep unnamed aggregate totals consistent with the eligible dataset and suppress restricted detail according to access and disclosure policy.

## Migration lifecycle

1. Accept supported structured files through approved secure intake. Read CSV and supported XLSX without executing workbook content. Validate column mapping, row structure and resource limits. Version and reuse approved mappings.
2. Stage a batch with exact original rows, worksheet and line references, source kind, source record and relationship identifiers, source year/date or timestamp, and parsed values. Preserve original input and normalized interpretation separately. Handle mixed-year batches per row. Keep source-effective date separate from trusted import time.
3. Offer an authorized preview with row and mapping errors, duplicate or existing-record candidates, ambiguous dates, and the scope of permitted decisions. Restricted names must stay hidden from an account missing the corresponding viewing permission. Missing permissions must never cause silent approval, rejection or loss of rows.
4. Compare reliable timestamps chronologically. Use Asia/Manila for comparable authoritative calendar-day values and preserve date-only intent. Same-date, missing, invalid and ambiguous order require authorized review. Older imports must not overwrite newer official values. Even newer candidates require verification and approval. Preserve permanent Resident IDs and link originals to the accepted outcome.
5. Use stable provenance keys and idempotence for repeat imports. Apply authorized writes, source linkage, current comparisons and audit together. Record batch/row outcomes, reject stale decisions without partial updates and design tested rollback, recovery and retry paths. Use historical imports as source evidence under the approved rules, with finalized Census revisions and current population kept separate.

Confirm production source formats, retention and any independent legacy browser-store migration with the team and barangay before implementation. Preserve that legacy store and historical references until an explicitly authorized migration decision.
