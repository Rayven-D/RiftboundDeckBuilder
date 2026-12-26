// Emulators only. Makes accounts A, B, C, R and the price and stand-in documents. node seed.mjs <repo root> <out folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
const [root, out] = process.argv.slice(2);
const P = 'demo-rift-builder', AUTH = 'http://127.0.0.1:9099', FS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const RUN = Date.now().toString(36).slice(-5);
const enc = (v) => v === null ? { nullValue: null } : v instanceof Date ? { timestampValue: v.toISOString() } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
  : typeof v === 'object' ? { mapValue: { fields: encMap(v) } } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v };
const encMap = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
const write = async (path, doc) => { const r = await fetch(`${FS}/${path}`, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: encMap(doc) }) }); if (!r.ok) throw new Error(path + ' ' + (await r.text()).slice(0, 400)); };
const snap = JSON.parse(readFileSync(`${root}/data/cards.json`, 'utf8'));
const seen = JSON.parse(readFileSync(`${root}/web/src/app/core/changelog/changelog.json`, 'utf8'));
const dated = (Array.isArray(seen) ? seen : seen.entries).find((e) => e.date).version;
const at = new Date(Date.now() - 86400000), meta = () => ({ schemaVersion: 1, updatedAt: at, syncedAt: new Date() });
async function account(tag, name) {
  const email = `${tag}-${RUN}@example.test`, password = `${tag}-${randomBytes(6).toString('hex')}`;
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) });
  const { localId: uid, idToken } = await r.json();
  await write(`users/${uid}`, { ...meta(), createdAt: at, lastClientVersion: 'web-dev', lastSeenRelease: dated });
  const c = await fetch(`http://127.0.0.1:5001/${P}/us-south1/claimUsername`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ data: { username: name } }) });
  if (!c.ok) throw new Error('claimUsername ' + (await c.text()).slice(0, 300));
  return { tag, email, password, uid, username: name };
}
const accounts = [await account('a', `SweepA${RUN}`), await account('b', `SweepB${RUN}LongNameX`), await account('c', `SweepC${RUN}`), await account('r', `SweepR${RUN}`)];
const R = accounts[3].uid;
// R: real cards. 2 of every third card, 3 of each Kai'Sa-domain card, 1 or none of the rest; some foil and promo marks.
const cards = {}; let i = 0;
for (const c of snap.cards) { i++; const n = i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0; if (!n) continue; const id = c.defaultPrintingId; cards[c.cardKey] = { q: n, t: at.getTime(), p: { [id]: n }, ...(i % 30 === 0 ? { m: { [id]: { f: 1 } } } : {}) }; }
await write(`users/${R}/state/collection`, { ...meta(), catalogVersion: snap.catalogVersion, cards });
await write(`users/${R}/state/folders`, { ...meta(), folders: {}, placements: {}, copiesMigratedAt: at });
// Invented prices; every 9th printing has none.
const p = {}; snap.printings.forEach((x, n) => { const id = x.printingId ?? x.id; if (n % 9) p[id] = { id: 900000 + n, n: Number(((n * 37 % 900) / 50 + 0.05).toFixed(2)), f: Number(((n * 53 % 900) / 25 + 0.15).toFixed(2)) }; });
const now = new Date().toISOString();
await write('prices/tcgplayer', { schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, currency: 'USD', buildAt: now, syncedAt: now, p, stats: { linked: Object.keys(p).length, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 } });
const e = (set, number, cardKey, id, x = {}) => ({ set, number, name: `product ${id}`, cardKey, id, ...x });
await write('prices/standins', { schemaVersion: 1, enabled: true, source: 'tcgcsv', categoryId: 89, buildAt: now, syncedAt: now, s: {
  'UNL-R01': e('UNL', 'R01', 'fury rune', 900947, { n: 0.2, f: 0.6 }), 'SFD-R01': e('SFD', 'R01', 'fury rune', 900933, { n: 0.3, f: 0.9 }), 'OGN-007b/298': e('OGN', '007b/298', 'fury rune', 900935, { f: 5, promo: true }), 'SGN-001/003': e('SGN', '001/003', 'bashful bloom', 900941) },
  was: {}, promo: ['OGN-055/298', 'OGN-030a/298'] });
writeFileSync(`${out}/accounts.json`, JSON.stringify({ run: RUN, accounts }, null, 1));
console.log(accounts.map((a) => `${a.tag.toUpperCase()} ${a.email} ${a.username} ${a.uid}`).join('\n'), '\nR cards', Object.keys(cards).length, 'prices', Object.keys(p).length);
