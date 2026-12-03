# Income Engine v4.0 — Technical Audit & Upgrade Plan

## Repository baseline
- Repository: bappykhan6434-max/income-engine-dashboard
- Baseline branch: main
- Development branch: v4-development
- Baseline file: index.html
- Baseline deployment workflow: .github/workflows/main.yml

## Current implementation audit
### Working in source
- Single-page dashboard with Overview, Business Research, Services & Offers, Portfolio, Client Pipeline, and Tasks.
- Local browser persistence using localStorage key `income-engine-dashboard-v1`.
- Add and Delete operations for each collection.
- JSON backup export and import.
- Basic responsive layout.
- GitHub Pages deployment workflow.

### Gaps and risks found
1. No Edit/Update operation for saved records.
2. No AI research integration or automation workflow exists in v1.0.
3. All data is local to one browser/device; no cloud synchronization.
4. Backup import replaces current data after confirmation; no merge or pre-restore snapshot.
5. The import validation checks that the five collections are arrays, but does not deeply validate individual records.
6. There is no schema migration strategy for future versions.
7. No automated tests currently exist for add/edit/delete, persistence, export, or import.
8. Static HTML cannot safely keep a private AI API key. Any direct browser-side secret would be exposed.

## Data protection rules for v4.0
- Keep the original `main` branch as the stable v1.0 baseline until v4.0 is tested.
- Develop on `v4-development`; do not overwrite the baseline during initial implementation.
- Preserve the existing localStorage key and migrate data non-destructively.
- Add schema versioning and validated import.
- Before any migration, provide a downloadable backup and never silently discard existing records.
- Never embed private API keys in the public HTML/JavaScript.

## v4.0 target architecture
### Design system
- Deep Leaf Green, Deep Purple, and White palette.
- High-contrast text, restrained accent use, consistent colored buttons.
- Responsive, uncluttered navigation and clear forms.

### Functional improvements
- Create, Read, Update, Delete for all records.
- Search, filter, and status tracking where useful.
- Backup export, validated restore, and pre-restore backup.
- Data schema versioning and migration.
- Clear success/error feedback and empty states.

### AI-assisted workflow (initial no-API approach)
- Dashboard creates a structured research brief from a niche/topic and source URLs.
- User sends the brief to ChatGPT for web research and analysis.
- Research output is reviewed, then imported/saved into the dashboard.
- Approved research can be converted into service-offer drafts and portfolio task plans.
- No claim of background or autonomous research from static HTML alone.

### Later automation
- Only add direct AI/API integration through a secure backend or trusted server-side proxy.
- Keep API credentials out of public repository and browser code.
- Evaluate free-tier limits and operating costs before enabling any paid service.

## Release gates
1. Complete technical audit and protect existing data.
2. Implement v2.0 AI Research workflow.
3. Implement v3.0 offer generation and linking.
4. Implement v4.0 portfolio builder and workflow connections.
5. Test persistence, CRUD, backup/restore, migration, accessibility, and mobile layout.
6. Deploy only after tests pass and user reviews the release candidate.

## Important limitation
The repository source does not contain the user's browser localStorage data. The user must download a JSON backup from the live v1.0 dashboard before replacing or migrating browser data.

## Execution log — Step 02 (2026-12-03)
- Updated `index.html` on `v4-development` with the Deep Leaf Green + Deep Purple + White visual system.
- Added an AI Research Center form for topic, target market, audience, research type, source URLs, and research goal.
- Added structured research-prompt generation, copy-to-clipboard with a selection fallback, and an Open ChatGPT action.
- Added saving the generated research brief to Research Notes, clearly marked as pending findings until actual research is completed.
- Preserved the v1.0 localStorage key `income-engine-dashboard-v1` and all five original data collections.
- Improved restore flow to download a pre-restore backup before replacing current data.
- Kept AI/API credentials out of the public source; this version does not claim autonomous background research.
- Source-level verification after commit confirmed the AI Research Center, palette tokens, prompt-copy flow, pre-restore backup, original storage key, and original collections are present. No browser runtime test has been completed yet.
- The user's uploaded JSON backup contains one Research record and empty Offers, Portfolio, Leads, and Tasks collections. It is not embedded in the public repository; the user will restore the backup in their own browser when testing the development build.
- Commit: `b8af9e928912a204ac351d0d4980765d327ba1d4`
