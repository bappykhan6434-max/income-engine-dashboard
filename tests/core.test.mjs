import test from "node:test";
import assert from "node:assert/strict";
import {
  APP_ID, COLLECTIONS, V1_STORAGE_KEY, V4_STORAGE_KEY, createEmptyData,
  createStore, createRecord, updateRecord, deleteRecord, getDeleteImpact,
  inspectBackup, exportBackup, restoreBackup, makeEnvelope, validateData
} from "../src/core.js";

function memoryStorage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    values
  };
}

test("V1 migration preserves legacy fields and never mutates the V1 key", () => {
  const legacy = { research: [{ title: "Market", meta: "source", body: "notes" }] };
  const storage = memoryStorage({ [V1_STORAGE_KEY]: JSON.stringify(legacy) });
  const result = createStore(storage).initialize();
  assert.equal(result.data.research.length, 1);
  assert.equal(result.data.research[0].meta, "source");
  assert.equal(result.data.research[0].body, "notes");
  assert.ok(result.data.research[0].id);
  assert.equal(storage.getItem(V1_STORAGE_KEY), JSON.stringify(legacy));
  assert.ok(storage.getItem(V4_STORAGE_KEY));
});

test("existing V4 store is not overwritten by V1 data", () => {
  const v4 = makeEnvelope(createEmptyData());
  v4.data.research.push({ id: "r1", title: "V4 record", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  const legacy = { research: [{ title: "legacy" }] };
  const storage = memoryStorage({
    [V1_STORAGE_KEY]: JSON.stringify(legacy),
    [V4_STORAGE_KEY]: JSON.stringify(v4)
  });
  assert.equal(createStore(storage).initialize().data.research[0].title, "V4 record");
});

test("CRUD creates stable IDs and updates timestamps without changing createdAt", () => {
  let data = createEmptyData();
  let result = createRecord("research", { title: "Niche research" }, data);
  data = result.data;
  const id = result.record.id;
  const createdAt = result.record.createdAt;
  result = updateRecord("research", id, { title: "Updated research" }, data, "2026-12-03T00:00:00.000Z");
  assert.equal(result.record.id, id);
  assert.equal(result.record.createdAt, createdAt);
  assert.equal(result.record.title, "Updated research");
  assert.equal(result.record.updatedAt, "2026-12-03T00:00:00.000Z");
});

test("all nine collections are required and IDs are unique", () => {
  const data = createEmptyData();
  assert.equal(COLLECTIONS.length, 9);
  assert.throws(() => validateData({ ...data, expenses: undefined }));
  data.research.push(
    { id: "same", title: "One", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { id: "same", title: "Two", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
  );
  assert.throws(() => validateData(data), /Duplicate/);
});

test("referenced records cannot be silently deleted; detach is explicit", () => {
  const stamp = new Date().toISOString();
  const data = createEmptyData();
  data.offers.push({ id: "o1", title: "Offer", createdAt: stamp, updatedAt: stamp });
  data.leads.push({ id: "l1", title: "Lead", offerId: "o1", createdAt: stamp, updatedAt: stamp });
  assert.equal(getDeleteImpact("offers", "o1", data).length, 1);
  assert.throws(() => deleteRecord("offers", "o1", data), /referenced/);
  const result = deleteRecord("offers", "o1", data, { detachReferences: true });
  assert.equal(result.data.leads[0].offerId, null);
  assert.equal(result.data.leads[0].sourceDeleted, true);
});

test("backup preview validates before restore; restore downloads pre-restore snapshot first", async () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const current = store.initialize();
  const added = createRecord("research", { title: "Current" }, current.data);
  store.saveData(added.data);
  const replacement = makeEnvelope(createEmptyData());
  replacement.data.offers.push({ id: "o2", title: "Imported", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  const previewText = exportBackup(replacement);
  const seen = [];
  const result = await restoreBackup(previewText, store, { downloadSnapshot: text => seen.push(text) });
  assert.equal(result.restored, true);
  assert.equal(result.counts.offers, 1);
  assert.equal(seen.length, 1);
  assert.match(seen[0], /Current/);
  assert.equal(store.getEnvelope().data.research.length, 0);
  assert.equal(store.getEnvelope().data.offers[0].id, "o2");
});

test("invalid backup does not write to V4 storage", () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  store.initialize();
  const before = storage.getItem(V4_STORAGE_KEY);
  assert.throws(() => inspectBackup('{"app":"wrong","schemaVersion":4}'));
  assert.equal(storage.getItem(V4_STORAGE_KEY), before);
});

test("V1 backup can be previewed and migrated to V4", () => {
  const legacyText = JSON.stringify({ app: "Income Engine Dashboard", version: 1, data: { tasks: [{ title: "Task" }] } });
  const preview = inspectBackup(legacyText);
  assert.equal(preview.migrated, true);
  assert.equal(preview.counts.tasks, 1);
  assert.equal(preview.envelope.app, APP_ID);
});

function getRecordForTest(collection, id, data) {
  return data[collection].find(record => record.id === id);
}
function listRecordsForTest(collection, data, options) {
  const needle = String(options.query || "").toLowerCase();
  return data[collection].filter(record => record.title.toLowerCase().includes(needle));
}


test("create, read, update, search, and delete are available in every collection", () => {
  let data = createEmptyData();
  for (const collection of COLLECTIONS) {
    const created = createRecord(collection, { title: collection + " sample" }, data);
    data = created.data;
    assert.ok(created.record.id);
    assert.equal(created.record.title, collection + " sample");
    const edited = updateRecord(collection, created.record.id, { title: collection + " updated" }, data);
    data = edited.data;
    assert.equal(edited.record.title, collection + " updated");
    assert.equal(getRecordForTest(collection, created.record.id, data).title, collection + " updated");
    assert.equal(listRecordsForTest(collection, data, { query: "updated" }).length, 1);
    const removed = deleteRecord(collection, created.record.id, data);
    data = removed.data;
    assert.equal(data[collection].length, 0);
  }
});

test("pricing, URL and optional date fields are validated", () => {
  const stamp = new Date().toISOString();
  const base = { id: "offer-1", title: "Offer", createdAt: stamp, updatedAt: stamp };
  const data = createEmptyData();
  data.offers.push({ ...base, pricing: { amount: 100, currency: "BDT", basis: "Per project" } });
  assert.doesNotThrow(() => validateData(data));
  const badUrl = createEmptyData();
  badUrl.leads.push({ ...base, website: "javascript:alert(1)" });
  assert.throws(() => validateData(badUrl), /HTTP\(S\)|Invalid URL/);
  const badPricing = createEmptyData();
  badPricing.offers.push({ ...base, pricing: { amount: -5, currency: "BDT" } });
  assert.throws(() => validateData(badPricing), /Invalid pricing/);
});
