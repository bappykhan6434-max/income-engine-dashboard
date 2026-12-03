# Core foundation module

This folder contains the V4 browser-only data engine. It is intentionally separate from the V1 `index.html` until UI integration is approved and tested.

## Local development tests

Requires Node.js 18 or later:

```bash
node --test tests/core.test.mjs
```

## Browser integration

Load `src/core.js` as an ES module. Call `createStore()` and `initialize()` before rendering data. Do not read or write the V1 key except through the one-time read-only migration path.

Restore flow: call `inspectBackup(text)` to display the preview; after the user confirms, call `restoreBackup(text, store, { downloadSnapshot })`. The callback must complete a downloadable snapshot before the V4 store is replaced.
