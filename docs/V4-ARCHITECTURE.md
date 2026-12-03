# Income Engine V4 — Architecture & Data Model

## 1. Architecture decision
V4 is a static, local-first web application for its first release. It will run on GitHub Pages without a server or paid API. The application is organized into small, testable modules:
- UI / navigation layer
- domain modules (research, business models, offers, portfolio, CRM, delivery, finance)
- application services (validation, linking, workflow suggestions, reports)
- persistence adapter (browser localStorage)
- import/export and migration services

No private API key, credential, or user record is sent to a third party. AI-assisted research uses copyable prompts for ChatGPT; it is not represented as autonomous background research.

## 2. Storage and migration strategy
- V1 key: `income-engine-dashboard-v1` (read-only migration source).
- V4 key: `income-engine-dashboard-v4` (new canonical store).
- On first V4 launch, if V4 data is absent and V1 data exists, validate and migrate the five V1 collections.
- Keep the V1 key untouched after migration. Never delete it automatically.
- Add stable IDs and timestamps to legacy records. Preserve original fields and content.
- Do not silently overwrite an existing V4 store with V1 data.
- If migration fails, keep both original stores unchanged and show an actionable error.
- Browser localStorage is device/browser-specific; it is not cloud sync.

## 3. Canonical data envelope
```json
{
  "app": "income-engine-dashboard",
  "schemaVersion": 4,
  "updatedAt": "ISO-8601 timestamp",
  "data": {
    "research": [],
    "businessModels": [],
    "offers": [],
    "portfolio": [],
    "leads": [],
    "projects": [],
    "tasks": [],
    "revenue": [],
    "expenses": []
  }
}
```

Every record has:
- `id`: stable unique identifier (UUID preferred).
- `createdAt`, `updatedAt`: ISO-8601 timestamps.
- `title`: human-readable record name.
- `status`: module-specific state where applicable.
- relationship fields such as `researchId`, `businessModelId`, `offerId`, `portfolioId`, `leadId`, or `projectId` reference another record by ID, not by array position.

## 4. Collections and key fields

### research
`title, market, audience, researchType, sources[], findings, customerSegments[], painPoints[], competitors[], assumptions[], validationStatus, decision, nextAction`

### businessModels
`title, researchId, customer, problem, valueProposition, deliveryModel, acquisitionChannels[], costAssumptions[], revenueModel, risks[], validationTests[], status`

### offers
`title, businessModelId, targetClient, problemSolved, scope, deliverables[], exclusions[], turnaround, pricing{amount,currency,basis}, proofPoints[], status`

### portfolio
`title, offerId, projectType, evidenceType, problem, process, deliverables[], sampleUrl, result, resultEvidence, status`
- `evidenceType` must distinguish `sample`, `simulated`, and `client-work`.
- Never imply a simulated result is a real client outcome.

### leads
`title, company, website, source, contactName, contactRole, contactDetails, fitNotes, painPoint, offerId, stage, nextAction, followUpAt, notes`
- Contact details are entered or verified by the user.
- No automated outreach or proposal submission.

### projects
`title, leadId, offerId, agreedScope, deliverables[], milestones[], startAt, dueAt, status, blockers[], completionNotes`

### tasks
`title, module, relatedRecordId, projectId, dueAt, priority, status, details`

### revenue
`title, projectId, leadId, amount, currency, expectedAt, receivedAt, paymentStatus, notes`

### expenses
`title, projectId, amount, currency, category, incurredAt, paymentStatus, notes`

## 5. Relationship graph
Research → Business Model → Offer → Portfolio proof → Lead → Project → Revenue / Expense.
Tasks may be attached to any module record and optionally to a project. Relationships are optional while an item is a draft, but validated before a workflow transition that requires them.

Deletion policy:
- Warn when a record is referenced by other records.
- Offer safe choices: cancel, or delete while retaining dependants with a visible “source deleted” warning / clear link.
- Never cascade-delete related business records silently.

## 6. CRUD and validation rules
- All collections support create, read, update, and delete.
- IDs are immutable. Updating a record changes `updatedAt`, not `createdAt`.
- Required text fields are trimmed and length-limited.
- URLs must be valid HTTP(S) URLs where a URL is required.
- Money values are non-negative finite numbers; currency is stored explicitly (default UI currency may be BDT but the data must support other currencies).
- Dates are ISO-8601 strings; optional dates remain null/empty rather than fabricated.
- Render user-provided text as text, never as executable HTML.
- Search/filter/sort operate on normalized records.

## 7. Backup and restore contract
- Export includes app identifier, schemaVersion, exportedAt, and all nine collections.
- Import parses and validates the entire backup before any write.
- Show counts per collection and schema version before confirmation.
- Before restore, generate and download a snapshot of current V4 data.
- If parsing, validation, or pre-restore backup creation fails, do not replace current data.
- Write the new store in one operation, read it back, and verify it before reporting success.
- Reject unknown app identifiers and unsupported future schema versions.
- Keep a migration adapter for supported older backup versions.

## 8. UI and module boundaries
- Command Center reads summarized state; it does not own business records.
- Each module owns its forms, validation, list/detail views, and CRUD operations.
- Shared components handle navigation, form controls, status, search, confirmations, notifications, and empty states.
- The application service layer owns cross-module linking and workflow transition checks.
- System & Data Control owns backup, restore, migration status, and storage warnings.

## 9. Test contract
Required tests before release:
1. V1 migration preserves all original fields and record counts.
2. Migration is idempotent and does not overwrite existing V4 data.
3. CRUD works for all nine collections.
4. IDs remain stable after edit and reload.
5. Links resolve correctly and broken links are visible.
6. Invalid backup leaves existing data byte-for-byte unchanged.
7. Valid backup round-trips all records and relationships.
8. Pre-restore backup is created before replacement.
9. Text containing HTML/script payloads renders inertly.
10. Desktop and narrow-mobile layouts remain usable.

## 10. Current constraints
- No cloud synchronization.
- No server-side authentication or multi-user permissions.
- No autonomous web research, background agent, or paid API.
- No client contact, outreach, proposal submission, or content publishing.
- No merge to `main` or live deployment without separate explicit approval.
