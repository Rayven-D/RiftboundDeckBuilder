import { readFileSync, writeFileSync } from 'node:fs';
const K = process.argv[2]; const { accounts } = JSON.parse(readFileSync(`${K}/accounts.json`, 'utf8'));
const BASE = 'http://localhost:4330';
for (const a of accounts) writeFileSync(`${K}/signin-${a.tag}.js`, `async (page) => {
  // clears this browser's data, then signs in as ${a.tag.toUpperCase()} (${a.username}) with the password form
  await page.goto('${BASE}/favicon.svg');
  await page.evaluate(async () => { localStorage.clear(); sessionStorage.clear(); for (const db of await indexedDB.databases()) await new Promise((r) => { const q = indexedDB.deleteDatabase(db.name); q.onsuccess = q.onerror = q.onblocked = r; }); for (const k of await caches.keys()) await caches.delete(k); });
  await page.goto('${BASE}/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const d = page.getByRole('dialog');
  await d.getByRole('textbox', { name: 'Email address' }).fill(${JSON.stringify(a.email)});
  await d.getByLabel('Password', { exact: true }).fill(${JSON.stringify(a.password)});
  await d.getByRole('button', { name: 'Sign in', exact: true }).click();
  await d.waitFor({ state: 'hidden', timeout: 30000 });
  await page.waitForTimeout(1500);
  return 'signed in as ${a.username}, dialogs open: ' + await page.getByRole('dialog').count();
}
`);
const cam = readFileSync(`${K}/cam.js`, 'utf8');
writeFileSync(`${K}/camera-on.js`, `async (page) => {
  // Fake rear camera. Run BEFORE opening Scan cards; it reloads the page. Then show a card with camera-card.js.
  ${cam}
  await CAM.installFakeCamera(page);
  await page.reload();
  return 'fake camera installed';
}
`);
writeFileSync(`${K}/camera-card.js`, `async (page) => {
  // Copy this body into browser_run_code_unsafe with your own card; null shows an empty table.
  const card = { code: 'OGN • 055/298', name: ['Wielder of Water'], light: true };
  await page.evaluate((c) => { window.__cam.card = c; }, card);
  return JSON.stringify(card);
}
`);
