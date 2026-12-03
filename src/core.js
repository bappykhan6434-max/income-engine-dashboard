/**
 * Income Engine V4 — local-first core foundation
 * No network calls. V1 storage is read-only; V4 uses a separate key.
 */
export const APP_ID = "income-engine-dashboard";
export const SCHEMA_VERSION = 4;
export const V1_STORAGE_KEY = "income-engine-dashboard-v1";
export const V4_STORAGE_KEY = "income-engine-dashboard-v4";
export const COLLECTIONS = Object.freeze([
  "research", "businessModels", "offers", "portfolio", "leads",
  "projects", "tasks", "revenue", "expenses"
]);

const RELATIONS = Object.freeze({
  businessModels: { researchId: "research" },
  offers: { businessModelId: "businessModels" },
  portfolio: { offerId: "offers" },
  leads: { offerId: "offers" },
  projects: { leadId: "leads", offerId: "offers" },
  tasks: { projectId: "projects" },
  revenue: { projectId: "projects", leadId: "leads" },
  expenses: { projectId: "projects" }
});

const LEGACY_COLLECTIONS = ["research", "offers", "portfolio", "leads", "tasks"];
const LEGACY_APP_NAMES = ["Income Engine Dashboard", APP_ID];

export function createEmptyData() {
  return Object.fromEntries(COLLECTIONS.map(name => [name, []]));
}

export function nowISO() {
  return new Date().toISOString();
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "ie-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requireText(value, label, max = 240) {
  if (typeof value !== "string" || !value.trim()) throw new Error(label + " is required.");
  if (value.trim().length > max) throw new Error(label + " is too long (max " + max + ").");
  return value.trim();
}

function validateRecord(record, collection, seenIds) {
  if (!isObject(record)) throw new Error("Invalid record in " + collection + ".");
  const id = requireText(record.id, collection + ".id", 128);
  requireText(record.title, collection + ".title", 240);
  if (seenIds.has(id)) throw new Error("Duplicate record id: " + id);
  seenIds.add(id);
  for (const field of ["createdAt", "updatedAt"]) {
    if (typeof record[field] !== "string" || Number.isNaN(Date.parse(record[field]))) {
      throw new Error("Invalid " + field + " on record " + id + ".");
    }
  }
  if (record.amount !== undefined && record.amount !== null &&
      (typeof record.amount !== "number" || !Number.isFinite(record.amount) || record.amount < 0)) {
    throw new Error("Invalid amount on record " + id + ".");
  }
  if (record.currency != null && record.currency !== "" && !/^[A-Z]{3}$/.test(record.currency)) {
    throw new Error("Invalid currency on record " + id + ".");
  }
  if (record.pricing != null) {
    if (!isObject(record.pricing) || (record.pricing.amount != null &&
        (typeof record.pricing.amount !== "number" || !Number.isFinite(record.pricing.amount) || record.pricing.amount < 0))) {
      throw new Error("Invalid pricing on record " + id + ".");
    }
    if (record.pricing.currency != null && !/^[A-Z]{3}$/.test(record.pricing.currency)) {
      throw new Error("Invalid pricing currency on record " + id + ".");
    }
  }
  for (const field of ["website", "sampleUrl"]) {
    if (record[field]) {
      let url;
      try { url = new URL(record[field]); } catch { throw new Error("Invalid URL in " + field + " on record " + id + "."); }
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP(S) URLs are allowed in " + field + ".");
    }
  }
  for (const field of ["dueAt", "followUpAt", "startAt", "expectedAt", "receivedAt", "incurredAt"]) {
    if (record[field] != null && record[field] !== "" &&
        (typeof record[field] !== "string" || Number.isNaN(Date.parse(record[field])))) {
      throw new Error("Invalid date in " + field + " on record " + id + ".");
    }
  }
  return record;
}

export function validateData(data) {
  if (!isObject(data)) throw new Error("Backup data must be an object.");
  for (const name of COLLECTIONS) {
    if (!Array.isArray(data[name])) throw new Error("Missing or invalid collection: " + name);
  }
  const seen = new Set();
  for (const name of COLLECTIONS) data[name].forEach(record => validateRecord(record, name, seen));
  for (const [collection, fields] of Object.entries(RELATIONS)) {
    for (const record of data[collection]) {
      for (const [field, targetCollection] of Object.entries(fields)) {
        const targetId = record[field];
        if (targetId != null && targetId !== "" &&
            !data[targetCollection].some(target => target.id === targetId)) {
          throw new Error("Broken relationship: " + collection + "." + field + " → " + targetId);
        }
      }
    }
  }
  return data;
}

export function makeEnvelope(data, timestamp = nowISO()) {
  validateData(data);
  return { app: APP_ID, schemaVersion: SCHEMA_VERSION, updatedAt: timestamp, data };
}

function migrateLegacyData(legacyData, timestamp = nowISO()) {
  if (!isObject(legacyData)) throw new Error("V1 data is not an object.");
  const data = createEmptyData();
  for (const name of LEGACY_COLLECTIONS) {
    const records = legacyData[name] ?? [];
    if (!Array.isArray(records)) throw new Error("V1 collection is invalid: " + name);
    data[name] = records.map((old, index) => {
      if (!isObject(old)) throw new Error("Invalid V1 record in " + name + ".");
      const createdAt = typeof old.createdAt === "string" && !Number.isNaN(Date.parse(old.createdAt))
        ? old.createdAt : timestamp;
      return {
        ...old,
        id: typeof old.id === "string" && old.id.trim() ? old.id : makeId() + "-" + index,
        title: typeof old.title === "string" && old.title.trim() ? old.title.trim() : "(Untitled legacy item)",
        createdAt,
        updatedAt: typeof old.updatedAt === "string" && !Number.isNaN(Date.parse(old.updatedAt))
          ? old.updatedAt : createdAt
      };
    });
  }
  return makeEnvelope(data, timestamp);
}

export function migrateV1Backup(backup) {
  if (!isObject(backup) || !LEGACY_APP_NAMES.includes(backup.app) || backup.version !== 1) {
    throw new Error("Unsupported V1 backup format.");
  }
  return migrateLegacyData(backup.data, backup.exportedAt && !Number.isNaN(Date.parse(backup.exportedAt))
    ? backup.exportedAt : nowISO());
}

export function createStore(storage = globalThis.localStorage) {
  if (!storage) throw new Error("Browser localStorage is unavailable.");
  function readRaw(key) {
    try { return storage.getItem(key); }
    catch (error) { throw new Error("Could not read browser storage: " + error.message); }
  }
  function writeEnvelope(envelope) {
    const safe = makeEnvelope(envelope.data, nowISO());
    const serialized = JSON.stringify(safe);
    const previous = readRaw(V4_STORAGE_KEY);
    try {
      storage.setItem(V4_STORAGE_KEY, serialized);
      const readBack = storage.getItem(V4_STORAGE_KEY);
      if (readBack !== serialized) throw new Error("Storage read-back did not match.");
    } catch (error) {
      // Restore the previous value if a post-write verification fails.
      try {
        if (previous === null) storage.removeItem(V4_STORAGE_KEY);
        else storage.setItem(V4_STORAGE_KEY, previous);
      } catch { /* preserve the original storage error */ }
      throw new Error("Could not safely save V4 data: " + error.message);
    }
    return safe;
  }

  function initialize() {
    const current = readRaw(V4_STORAGE_KEY);
    if (current !== null) {
      let parsed;
      try { parsed = JSON.parse(current); } catch { throw new Error("V4 storage is damaged; existing data was not changed."); }
      validateEnvelope(parsed);
      return parsed;
    }
    const legacyRaw = readRaw(V1_STORAGE_KEY);
    if (legacyRaw !== null) {
      let legacy;
      try { legacy = JSON.parse(legacyRaw); }
      catch { throw new Error("V1 storage could not be parsed; neither storage key was changed."); }
      const migrated = migrateLegacyData(legacy);
      // V1 is deliberately read-only. Only the new V4 key is written.
      return writeEnvelope(migrated);
    }
    return writeEnvelope(makeEnvelope(createEmptyData()));
  }

  function getEnvelope() {
    const raw = readRaw(V4_STORAGE_KEY);
    if (raw === null) return initialize();
    let parsed;
    try { parsed = JSON.parse(raw); } catch { throw new Error("V4 storage is damaged."); }
    validateEnvelope(parsed);
    return parsed;
  }

  function saveData(data) {
    validateData(data);
    return writeEnvelope(makeEnvelope(data));
  }

  return Object.freeze({ initialize, getEnvelope, saveData, storage });
}

export function validateEnvelope(envelope) {
  if (!isObject(envelope) || envelope.app !== APP_ID) throw new Error("This is not an Income Engine backup.");
  if (envelope.schemaVersion !== SCHEMA_VERSION) {
    throw new Error("Unsupported schema version: " + envelope.schemaVersion);
  }
  if (typeof envelope.updatedAt !== "string" || Number.isNaN(Date.parse(envelope.updatedAt))) {
    throw new Error("Invalid backup timestamp.");
  }
  validateData(envelope.data);
  return envelope;
}

export function createRecord(collection, input, data, timestamp = nowISO()) {
  assertCollection(collection);
  if (!isObject(input)) throw new Error("Record input must be an object.");
  const record = {
    ...input,
    id: makeId(),
    title: requireText(input.title, "Title"),
    createdAt: timestamp,
    updatedAt: timestamp
  };
  const next = structuredClone(data);
  next[collection].unshift(record);
  validateData(next);
  return { data: next, record };
}

export function updateRecord(collection, id, patch, data, timestamp = nowISO()) {
  assertCollection(collection);
  if (!isObject(patch)) throw new Error("Update must be an object.");
  const index = data[collection].findIndex(item => item.id === id);
  if (index < 0) throw new Error("Record not found.");
  if (Object.hasOwn(patch, "id") && patch.id !== id) throw new Error("Record IDs cannot be changed.");
  const next = structuredClone(data);
  const previous = next[collection][index];
  next[collection][index] = {
    ...previous, ...patch, id,
    title: requireText(patch.title ?? previous.title, "Title"),
    createdAt: previous.createdAt,
    updatedAt: timestamp
  };
  validateData(next);
  return { data: next, record: next[collection][index] };
}

export function getRecord(collection, id, data) {
  assertCollection(collection);
  return data[collection].find(item => item.id === id) ?? null;
}

export function listRecords(collection, data, options = {}) {
  assertCollection(collection);
  const { query = "", status = "", sort = "updatedAt", direction = "desc" } = options;
  const needle = String(query).trim().toLocaleLowerCase();
  return data[collection].filter(record => {
    const matchesText = !needle || Object.values(record).some(value =>
      typeof value === "string" && value.toLocaleLowerCase().includes(needle));
    return matchesText && (!status || record.status === status);
  }).slice().sort((a, b) => {
    const av = a[sort] ?? "", bv = b[sort] ?? "";
    const result = String(av).localeCompare(String(bv), undefined, { numeric: true });
    return direction === "asc" ? result : -result;
  });
}

export function getDeleteImpact(collection, id, data) {
  assertCollection(collection);
  const references = [];
  for (const [sourceCollection, fields] of Object.entries(RELATIONS)) {
    for (const [field, targetCollection] of Object.entries(fields)) {
      if (targetCollection === collection) {
        for (const record of data[sourceCollection]) {
          if (record[field] === id) references.push({ collection: sourceCollection, id: record.id, field });
        }
      }
    }
  }
  return references;
}

export function deleteRecord(collection, id, data, options = {}) {
  assertCollection(collection);
  const impact = getDeleteImpact(collection, id, data);
  if (impact.length && options.detachReferences !== true) {
    const error = new Error("Record is referenced by " + impact.length + " other item(s).");
    error.references = impact;
    throw error;
  }
  const next = structuredClone(data);
  next[collection] = next[collection].filter(record => record.id !== id);
  if (options.detachReferences === true) {
    for (const ref of impact) {
      const dependent = next[ref.collection].find(record => record.id === ref.id);
      if (dependent) {
        dependent[ref.field] = null;
        dependent.sourceDeleted = true;
        dependent.updatedAt = nowISO();
      }
    }
  }
  validateData(next);
  return { data: next, detached: impact };
}

function assertCollection(collection) {
  if (!COLLECTIONS.includes(collection)) throw new Error("Unknown collection: " + collection);
}

export function exportBackup(envelope, timestamp = nowISO()) {
  validateEnvelope(envelope);
  return JSON.stringify({
    app: APP_ID, schemaVersion: SCHEMA_VERSION,
    updatedAt: timestamp, exportedAt: timestamp,
    data: envelope.data
  }, null, 2);
}

export function inspectBackup(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("Backup file is not valid JSON."); }
  if (parsed?.schemaVersion === SCHEMA_VERSION) {
    validateEnvelope(parsed);
    return { envelope: parsed, migrated: false, counts: collectionCounts(parsed.data) };
  }
  if (parsed?.version === 1) {
    const envelope = migrateV1Backup(parsed);
    validateEnvelope(envelope);
    return { envelope, migrated: true, counts: collectionCounts(envelope.data) };
  }
  throw new Error("Unsupported backup format or version.");
}

export function collectionCounts(data) {
  return Object.fromEntries(COLLECTIONS.map(name => [name, data[name].length]));
}

export async function restoreBackup(text, store, options = {}) {
  const preview = inspectBackup(text); // Full validation before any write.
  const current = store.getEnvelope();
  const currentSnapshot = exportBackup(current);
  if (typeof options.downloadSnapshot !== "function") {
    throw new Error("A pre-restore backup download handler is required.");
  }
  await options.downloadSnapshot(currentSnapshot);
  try {
    const saved = store.saveData(preview.envelope.data);
    validateEnvelope(saved);
    return { ...preview, restored: true };
  } catch (error) {
    // Best-effort rollback if a storage adapter fails after writing.
    try { store.saveData(current.data); } catch { /* preserve original error */ }
    throw new Error("Restore failed; previous data was preserved where storage allowed. " + error.message);
  }
}

export function downloadTextFile(filename, text, documentRef = globalThis.document) {
  if (!documentRef || !globalThis.URL || typeof Blob === "undefined") {
    throw new Error("File download is unavailable in this environment.");
  }
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = documentRef.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  // Give the browser time to start the download before releasing the object URL.
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
