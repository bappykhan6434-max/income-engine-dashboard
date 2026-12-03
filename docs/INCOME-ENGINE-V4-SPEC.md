# Income Engine V4 — Product Specification

## Product objective
Build a practical, low-cost, browser-based operating system for one-person and small-team income generation. It must connect the user's workflow from market research to a validated offer, portfolio proof, client pipeline, delivery, repeat work, and revenue tracking.

## Release principle
- V4 is the target product. V2 is not the product baseline and will not be merged or deployed.
- Build from the stable `main` branch, not from `v4-development`.
- All work remains on `v4-build` until the user reviews and explicitly approves release.
- Never publish, contact prospects, submit proposals, spend money, or activate paid services without separate explicit approval.

## Core modules
1. **Command Center** — today's priorities, pipeline summary, active projects, tasks due, income snapshot, and next recommended action.
2. **Market & Opportunity Research** — research records, evidence/source links, customer segments, pain points, competitor notes, assumptions, validation status, and decision.
3. **Business Model Planner** — target customer, problem, value proposition, delivery model, acquisition channel, cost assumptions, revenue model, risks, and validation tests.
4. **Service & Offer Builder** — service packages, scope, deliverables, exclusions, turnaround, pricing assumptions, ideal client, and status.
5. **Portfolio & Proof of Work** — demo projects, case studies, sample deliverables, process, evidence, links, and honest outcome labels (sample / simulated / client work).
6. **Client CRM** — prospects, company, website, source, contact details entered by the user, fit, pain point, stage, next action, and follow-up date. No automatic outreach.
7. **Execution & Delivery** — projects, milestones, task checklists, due dates, status, blockers, and completion notes.
8. **Revenue & Expense Tracker** — expected/actual revenue, payment status, direct costs, net amount, currency, and period summaries.
9. **System & Data Control** — import/export, automatic pre-restore backup, schema versioning, validation, restore preview, and clear local-storage/device warning.

## Connected workflow
Research → Business Model → Offer → Portfolio Project → Prospect/Lead → Project Delivery → Revenue → Repeat/Referral.
Each downstream record should be linkable to its upstream source by stable record ID. Avoid isolated duplicate data.

## Product requirements
- Full Create / Read / Update / Delete for every record type.
- Search, filters, sorting, status tags, and useful empty states.
- Form validation, safe text rendering, confirmation for destructive actions, and actionable error/success feedback.
- Responsive layout for desktop and mobile.
- Keyboard-accessible controls, visible focus states, and readable contrast.
- A clear setup guide and in-app workflow guidance.
- Backup format includes app identifier, schema version, export timestamp, and all user data.
- Restore validates the entire file before changing anything, shows a preview, downloads a pre-restore backup, and only then replaces data after confirmation.
- Migration path must preserve compatible V1 records and stable storage key where possible.
- No private API keys in browser code. No paid AI API integration in this release.
- AI assistance may prepare structured prompts/templates for use in ChatGPT; it must not claim autonomous/background research unless a secure backend and real integration are implemented and verified.

## Data and privacy model
- Initial V4 is local-first and stores data in the current browser/device. It does not provide cloud sync or multi-device backup.
- User owns backup files and should keep a second copy in a safe location.
- Do not collect or transmit data to third parties.
- Never include passwords, API keys, bank credentials, or unnecessary sensitive personal data in records or backups.

## Visual direction
- Deep Leaf Green + Deep Purple + White, with dark neutral surfaces and high-contrast text.
- Professional, compact, calm interface; avoid decorative clutter and oversized cards.
- Consistent spacing, typography, forms, tables, buttons, status labels, and mobile navigation.

## Build and release gates
### Gate A — Foundation
Data model, schema versioning, migration, routing/navigation, design system, storage adapter, backup/restore foundation.

### Gate B — Business workflow
Research, business model, offers, portfolio, CRM, execution/tasks, and revenue modules with linked records and full CRUD.

### Gate C — Assistance and automation
Prompt/template builders, reusable checklists, next-action suggestions based on stored statuses, and exportable reports. Any external integration must be optional, transparent, and separately authorized.

### Gate D — Quality assurance
Automated checks for migrations, CRUD, linked records, import validation, backup/restore, XSS-safe rendering, and responsive layout. Manual browser test on desktop and mobile.

### Gate E — Release candidate
Review the complete working preview, verify the original V1 backup can be imported, document limitations, and obtain explicit user approval before merging to `main` or deploying.

## Acceptance criteria
V4 is not complete until all core modules work, records can be edited and linked, backups round-trip without data loss, invalid imports leave current data unchanged, old V1 data can be migrated or restored, and desktop/mobile tests pass. Source-level inspection alone is not sufficient.

## Current status
- Stable baseline: `main` (V1).
- Experimental V2 branch: `v4-development` (not used as V4 base).
- V4 implementation branch: `v4-build`, created from `main`.
- Core automated suite: 10/10 passed.
- Playwright browser acceptance suite: passed for navigation, CRUD/edit persistence, search/filter, local date-time, relationship-safe deletion, backup/restore, invalid restore, refresh persistence, and narrow mobile viewport.
- Manual physical-device acceptance and user review remain before release approval.
- No changes to `main`; no deployment.
