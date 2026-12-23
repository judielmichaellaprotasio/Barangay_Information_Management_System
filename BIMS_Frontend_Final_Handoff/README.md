# BIMS frontend handoff

Barangay Information Management System for Barangay Southern Davao, Panabo City. This package contains the accepted frontend and the technical requirements for connecting it to a production backend. Nykko T. Manawat led final frontend integration. The package preserves Judiel’s visual design, module contributions and original attribution.

Start with [Setup and module map](Documentation/01_Setup_and_Module_Map.md). Serve `BIMS-frontend/bims/` over loopback HTTP and use fictional data. The accepted application’s bundled notes are preserved with the original files. Use this package’s setup guide and version record for the current handoff.

| Document | Purpose |
|---|---|
| [Setup and module map](Documentation/01_Setup_and_Module_Map.md) | Run the frontend and locate public, personnel and compatibility routes. |
| [Architecture and data dictionary](Documentation/02_Architecture_and_Data_Dictionary.md) | Identify browser adapters, canonical fields and relationships. |
| [API integration](Documentation/03_API_Integration.md) | Plan server contracts, transactions and error handling. |
| [Resident and record workflows](Documentation/04_Resident_and_Record_Workflows.md) | Preserve intake, evidence, identity, review and history rules. |
| [Census and migration](Documentation/05_Census_and_Migration.md) | Preserve finalized snapshots, source data and trusted chronology. |
| [Barangay documents](Documentation/06_Barangay_Documents.md) | Implement versioned requirements and every issuance gate. |
| [Security and permissions](Documentation/07_Security_and_Permissions.md) | Enforce authorization, privacy, secure evidence and accountable operations. |
| [Implementation checklist and limitations](Documentation/08_Backend_Checklist_and_Limitations.md) | Sequence implementation, verify parity and resolve open policies. |
| [Version and integrity](VERSION.md) | Review the accepted scope and verify the SHA-256 file inventory. |

The package contains browser simulations and no production backend. Keep any implementation in a separately authorized environment.
