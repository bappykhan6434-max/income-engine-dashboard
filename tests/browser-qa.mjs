import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ acceptDownloads: true, timezoneId: "Asia/Dhaka" });
const page = await context.newPage();
const base = process.env.BASE_URL || "http://127.0.0.1:8000";

async function openModule(name) {
  await page.locator(`#navigation [data-view="${name}"]`).click();
}
async function addRecord(values) {
  await page.locator("#newRecordBtn").click();
  for (const [key, value] of Object.entries(values)) {
    const field = page.locator(`#recordForm [name="${key}"]`);
    if (await field.evaluate(el => el.tagName === "SELECT")) {
      await field.selectOption({ label: String(value) });
    } else {
      await field.fill(String(value));
    }
  }
  await page.locator('#recordForm button[type="submit"]').click();
  await page.getByText("Record saved successfully.").waitFor();
}
async function cardByTitle(title) {
  return page.locator(".record").filter({ has: page.locator("h3", { hasText: title }) });
}

try {
  await page.goto(base);
  await page.getByRole("heading", { name: "Income Engine", exact: true }).waitFor();
  assert.match(await page.title(), /Income Engine V4/);

  // Create form state must not leak into the next module.
  await openModule("research");
  await page.locator("#newRecordBtn").click();
  await openModule("businessModels");
  assert.equal(await page.locator("#recordForm").count(), 0, "Create form leaked across modules");

  // Research create, edit persistence, search and status filtering.
  await openModule("research");
  await addRecord({
    title: "QA Bangladesh AI Market",
    market: "AI Automation Services",
    audience: "Small businesses",
    researchType: "Desk research",
    validationStatus: "In progress",
    findings: "Initial browser QA finding",
    status: "Researching"
  });
  let card = await cardByTitle("QA Bangladesh AI Market");
  assert.equal(await card.count(), 1);
  await card.locator("[data-edit]").click();
  await page.locator('#recordForm [name="findings"]').fill("Edit persisted after save");
  await page.locator('#recordForm [name="nextAction"]').fill("Verify search and filter");
  await page.locator('#recordForm button[type="submit"]').click();
  await page.getByText("Record saved successfully.").waitFor();
  card = await cardByTitle("QA Bangladesh AI Market");
  await card.locator("[data-edit]").click();
  assert.equal(await page.locator('#recordForm [name="findings"]').inputValue(), "Edit persisted after save");
  assert.equal(await page.locator('#recordForm [name="nextAction"]').inputValue(), "Verify search and filter");
  await page.locator("#cancelEdit").click();

  await page.locator("#searchInput").fill("QA Bangladesh AI Market");
  assert.equal(await page.locator(".record").count(), 1, "Search did not find the matching record");
  await page.locator("#searchInput").fill("definitely-not-a-record");
  assert.equal(await page.locator(".record").count(), 0, "Search did not filter non-matches");
  await page.locator("#searchInput").fill("");
  await page.locator("#statusFilter").selectOption({ label: "Researching" });
  assert.equal(await page.locator(".record").count(), 1, "Status filter did not return Researching record");
  await page.locator("#statusFilter").selectOption({ label: "All statuses" });

  // Local date/time must round-trip in Bangladesh time.
  await openModule("tasks");
  await addRecord({ title: "QA local date test", dueAt: "2026-12-04T09:30", priority: "High", status: "Not started" });
  let taskCard = await cardByTitle("QA local date test");
  await taskCard.locator("[data-edit]").click();
  assert.equal(await page.locator('#recordForm [name="dueAt"]').inputValue(), "2026-12-04T09:30");
  await page.locator("#cancelEdit").click();

  // Relationship-safe deletion: deleting an offer must retain its lead and detach the link.
  await openModule("businessModels");
  await addRecord({ title: "QA linked business model" });
  await openModule("offers");
  await page.locator("#newRecordBtn").click();
  await page.locator('#recordForm [name="title"]').fill("QA linked offer");
  await page.locator('#recordForm [name="businessModelId"]').selectOption({ label: "QA linked business model" });
  await page.locator('#recordForm button[type="submit"]').click();
  await page.getByText("Record saved successfully.").waitFor();
  await openModule("leads");
  await page.locator("#newRecordBtn").click();
  await page.locator('#recordForm [name="title"]').fill("QA linked lead");
  await page.locator('#recordForm [name="offerId"]').selectOption({ label: "QA linked offer" });
  await page.locator('#recordForm button[type="submit"]').click();
  await page.getByText("Record saved successfully.").waitFor();
  await openModule("offers");
  const offerCard = await cardByTitle("QA linked offer");
  page.once("dialog", dialog => dialog.accept());
  await offerCard.locator("[data-delete]").click();
  await page.getByText("Record deleted.").waitFor();
  await openModule("leads");
  const leadCard = await cardByTitle("QA linked lead");
  assert.equal(await leadCard.count(), 1, "Dependent lead was incorrectly deleted");
  await leadCard.locator("[data-edit]").click();
  assert.equal(await page.locator('#recordForm [name="offerId"]').inputValue(), "", "Deleted offer link was not detached");
  await page.locator("#cancelEdit").click();

  // Backup download must produce a readable V4 JSON file.
  const backupPromise = page.waitForEvent("download");
  await page.locator("#backupBtn").click();
  const backupDownload = await backupPromise;
  const backupPath = await backupDownload.path();
  const backup = JSON.parse(await readFile(backupPath, "utf8"));
  assert.equal(backup.app, "income-engine-dashboard");
  assert.equal(backup.schemaVersion, 4);
  for (const key of ["research","businessModels","offers","portfolio","leads","projects","tasks","revenue","expenses"]) {
    assert.ok(Array.isArray(backup.data[key]), `Backup missing ${key}`);
  }

  // Valid restore: pre-restore snapshot download, then data replacement.
  const stamp = "2026-12-03T00:00:00.000Z";
  const restoredRecord = { id: "qa-restore-record", title: "QA restored record", createdAt: stamp, updatedAt: stamp };
  const restoreData = Object.fromEntries(["research","businessModels","offers","portfolio","leads","projects","tasks","revenue","expenses"].map(k => [k, []]));
  restoreData.research.push(restoredRecord);
  const restoreFile = {
    name: "qa-restore.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ app: "income-engine-dashboard", schemaVersion: 4, updatedAt: stamp, exportedAt: stamp, data: restoreData }))
  };
  await page.locator("#backupFile").setInputFiles(restoreFile);
  await page.locator("#restoreDialog").waitFor({ state: "visible" });
  const snapshotPromise = page.waitForEvent("download");
  await page.locator("#confirmRestore").click();
  const snapshotDownload = await snapshotPromise;
  assert.match(snapshotDownload.suggestedFilename(), /pre-restore/);
  await page.getByText("Restore complete. Previous V4 snapshot downloaded.").waitFor({ timeout: 10000 });
  await openModule("research");
  assert.equal(await (await cardByTitle("QA restored record")).count(), 1, "Restore did not load the selected backup");

  // Invalid restore must leave the restored data intact.
  await page.locator("#backupFile").setInputFiles({
    name: "invalid.json", mimeType: "application/json", buffer: Buffer.from('{"app":"wrong"}')
  });
  await page.getByText("Unsupported backup format or version.").waitFor();
  assert.equal(await (await cardByTitle("QA restored record")).count(), 1, "Invalid restore changed existing data");

  // Refresh persistence and narrow-screen layout.
  await page.reload();
  await openModule("research");
  assert.equal(await (await cardByTitle("QA restored record")).count(), 1, "Data did not persist after refresh");
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(overflow, false, "Mobile layout has horizontal overflow");

  console.log("V4 browser QA: PASS — navigation, CRUD/edit, search, filter, Bangladesh local date, linked deletion, backup, restore, invalid restore, refresh persistence, mobile width.");
} finally {
  await browser.close();
}
