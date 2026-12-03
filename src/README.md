# Income Engine V4 — Core and dashboard

The V4 dashboard interface is integrated in the `v4-build` branch `index.html` and loads the local-first engine from `src/core.js`. The stable `main` branch remains unchanged; this branch is not deployed.

## Local development tests

Requires Node.js 18 or later:

```bash
node --test tests/core.test.mjs
```

The core suite contains 10 tests covering V1 migration, non-destructive storage, CRUD, stable IDs, all nine collections, relationship-safe deletion, backup/restore, URL and pricing validation. The Playwright browser suite covers module navigation, create/edit persistence, search, status filtering, Bangladesh local date-time round-trip, linked-record deletion, backup download, valid/invalid restore, refresh persistence, and a 390px mobile viewport.

## Browser data

- V1 source key: `income-engine-dashboard-v1` (read-only migration source).
- V4 canonical key: `income-engine-dashboard-v4`.
- The dashboard runs locally in the browser; it has no cloud sync or paid API.
- Keep regular JSON backups outside the browser.

## Restore workflow

The interface validates the complete selected backup and displays collection counts before confirmation. After confirmation it starts a pre-restore V4 snapshot download, waits briefly for the browser download to start, and then replaces V4 data. Browser download completion itself cannot be independently verified by the page; check the browser's download list.

## QA status

- Latest GitHub Actions V4 QA run: passed (core tests, dashboard module syntax check, and Playwright browser acceptance tests).
- Workflow: `.github/workflows/v4-qa.yml`.
- Browser test: `tests/browser-qa.mjs`.
- A physical-device/manual review is still recommended before release.

## Important limitations

V4 is local-first: browser/device storage only, with no cloud sync, autonomous research, or automatic client outreach. This is the `v4-build` development branch and is not deployed. Do not treat it as a public production service.
