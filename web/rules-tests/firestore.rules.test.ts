/**
 * SPEC-010 SYNC-110…114 and SYNC-171 (v0.27) security-rules tests against the Firestore emulator (AC 22, AC 28, AC 29).
 * Run: `cd web; npm run test:rules` (needs firebase-tools and a Java runtime the emulator accepts).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  RulesTestEnvironment,
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Firestore,
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  FieldPath,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const DECK = '0b7c0000-0000-4000-8000-000000000001';
const ts = (iso: string) => Timestamp.fromDate(new Date(iso));
const T = ts('2026-11-23T12:00:00Z');

const meta = () => ({ schemaVersion: 1, updatedAt: T, syncedAt: serverTimestamp() });
const account = () => ({ ...meta(), createdAt: T, lastClientVersion: 'web-0.0.0' });
const collectionDoc = () => ({
  ...meta(),
  catalogVersion: '0.2+2026-11-20T18:04:00Z',
  cards: { 'hextech ray': { q: 3, t: 1, p: { 'OGN-001a': 1 } } },
});
const tagsDoc = () => ({
  ...meta(),
  tags: {
    t_a1B2c3: { label: 'Trade Binder', key: 'trade binder', colour: null, excludeFromDecks: false, createdAt: T, updatedAt: T },
    t_Z9y8x7: { deleted: true, updatedAt: T },
  },
  assignments: { 'p:OGN-001a': { a: ['t_a1B2c3'], t: 1 }, 'u:lightning rush': { a: [], t: 2 } },
});
const locksDoc = () => ({
  ...meta(),
  // SYNC-017 v0.22: one entry per deck, key `d|<deckId>`; a v0.18 key may remain until the migration removes it.
  locks: {
    [`d|${DECK}`]: { lockedAt: T, updatedAt: T },
    'd|0b7c0000-0000-4000-8000-000000000002': { lockedAt: null, updatedAt: T },
    '0b7c0000-0000-4000-8000-000000000003|gust': { lockedAt: T, updatedAt: T },
  },
});
// SYNC-020 (v0.22): folders (live or tombstone) and placements `<folderId>|<cardKey>` → { c, t }.
const foldersDoc = () => ({
  ...meta(),
  folders: {
    f_Bnd001: { name: 'Binder', icon: 'binder', useForDecks: true, createdAt: T, updatedAt: T },
    f_Old001: { deleted: true, updatedAt: T },
  },
  placements: { "f_Bnd001|kai'sa, survivor": { c: { 'OGN-012': 2, u: 1 }, t: 1 }, 'f_Old001|gust': { c: {}, t: 2 } },
  copiesMigratedAt: T,
});
// SYNC-021 (v0.23): wishlist entries (live or tombstone), keyed by `w_` + 6 characters.
const wishlistDoc = () => ({
  ...meta(),
  entries: {
    w_a1B2c3: {
      cardKey: 'ion arc',
      printingId: 'OGN-012',
      anyPrinting: true,
      want: 2,
      fromDecks: { [DECK]: 2 },
      createdAt: T,
      updatedAt: T,
    },
    w_Old001: { deleted: true, updatedAt: T },
  },
});
const card = (n: number) => ({ cardKey: `card ${n}`, name: `Card ${n}`, qty: 1 });
const liveDeck = (over: Record<string, unknown> = {}) => ({
  ...meta(),
  createdAt: T,
  deletedAt: null,
  name: 'Kennen Tempo',
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'riot-text',
  notes: '',
  catalogVersion: '0.2+2026-11-20T18:04:00Z',
  legend: { cardKey: 'kennen', name: 'Kennen, Heart of the Tempest', qty: 1 },
  champion: null,
  main: [{ cardKey: 'hextech ray', name: 'Hextech Ray', qty: 3 }],
  sideboard: [],
  runes: [],
  battlefields: [],
  ...over,
});
const deckTombstone = () => ({ schemaVersion: 1, createdAt: T, updatedAt: T, deletedAt: T, syncedAt: serverTimestamp() });

const PATHS = [
  'users/uA',
  'users/uA/state/collection',
  'users/uA/state/tags',
  'users/uA/state/locks',
  'users/uA/state/folders',
  'users/uA/state/wishlist',
  `users/uA/decks/${DECK}`,
];
const VALID: Record<string, () => Record<string, unknown>> = {
  'users/uA': account,
  'users/uA/state/collection': collectionDoc,
  'users/uA/state/tags': tagsDoc,
  'users/uA/state/locks': locksDoc,
  'users/uA/state/folders': foldersDoc,
  'users/uA/state/wishlist': wishlistDoc,
  [`users/uA/decks/${DECK}`]: liveDeck,
};

let env: RulesTestEnvironment;
const db = (uid: string | null): Firestore =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore() as unknown as Firestore;
const ref = (f: Firestore, path: string) => doc(f, path);

async function seed(): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore() as unknown as Firestore;
    for (const p of PATHS) await setDoc(ref(f, p), { ...VALID[p](), syncedAt: T });
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rift-builder',
    firestore: { rules: readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8') },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed();
});

describe('SYNC-110 owner only', () => {
  it('SYNC-110 user B cannot get, list, create, update or delete any of user A’s documents (AC 22)', async () => {
    const b = db('uB');
    for (const p of PATHS) {
      await assertFails(getDoc(ref(b, p)));
      await assertFails(setDoc(ref(b, p), VALID[p]()));
      await assertFails(updateDoc(ref(b, p), { updatedAt: T, syncedAt: serverTimestamp() }));
      await assertFails(deleteDoc(ref(b, p)));
    }
    await assertFails(getDocs(collection(b, 'users/uA/state')));
    await assertFails(getDocs(collection(b, 'users/uA/decks')));
    await assertFails(getDocs(collection(b, 'users')));
  });

  it('SYNC-110 an unauthenticated request is denied on every path', async () => {
    const anon = db(null);
    for (const p of PATHS) {
      await assertFails(getDoc(ref(anon, p)));
      await assertFails(setDoc(ref(anon, p), VALID[p]()));
      await assertFails(deleteDoc(ref(anon, p)));
    }
    await assertFails(getDocs(collection(anon, 'users/uA/decks')));
  });

  it('SYNC-110 / SYNC-116 the owner can get every document and run both cursor queries', async () => {
    const a = db('uA');
    for (const p of PATHS) await assertSucceeds(getDoc(ref(a, p)));
    await assertSucceeds(getDocs(query(collection(a, 'users/uA/state'), where('syncedAt', '>', ts('2026-01-01T00:00:00Z')))));
    await assertSucceeds(getDocs(query(collection(a, 'users/uA/decks'), where('syncedAt', '>', ts('2026-01-01T00:00:00Z')))));
  });
});

describe('SYNC-111 known paths only', () => {
  it('SYNC-111 unknown paths are denied for the owner', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, 'users/uA/other/x'), { ...meta() }));
    await assertFails(getDoc(ref(a, 'users/uA/other/x')));
    await assertFails(setDoc(ref(a, 'users/uA/state/views'), { ...meta(), query: {} }));
    await assertFails(getDoc(ref(a, 'users/uA/state/views')));
    await assertFails(setDoc(ref(a, 'users/uA/decks/NOT-A-UUID'), liveDeck()));
    await assertFails(setDoc(ref(a, 'users/uA/decks/0B7C0000-0000-4000-8000-000000000001'), liveDeck()));
    await assertFails(setDoc(ref(a, 'other/x'), { a: 1 }));
  });
});

describe('SYNC-112 field validation', () => {
  it('SYNC-112 each valid document shape, including both tombstone forms, is allowed for its owner', async () => {
    const a = db('uA');
    for (const p of PATHS) await assertSucceeds(setDoc(ref(a, p), VALID[p]()));
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), deckTombstone()));
    await assertSucceeds(
      setDoc(
        ref(a, `users/uA/decks/${DECK}`),
        liveDeck({ duplicatedFrom: '0b7c0000-0000-4000-8000-000000000009', importRemovedLines: ['x'] }),
      ),
    );
  });

  it('SYNC-112 an extra key, a wrong schemaVersion or a client-set syncedAt is denied (AC 22)', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, 'users/uA'), { ...account(), email: 'rj@example.com' }));
    await assertFails(setDoc(ref(a, 'users/uA/state/collection'), { ...collectionDoc(), schemaVersion: 2 }));
    await assertFails(setDoc(ref(a, 'users/uA/state/collection'), { ...collectionDoc(), syncedAt: Timestamp.now() }));
    await assertFails(setDoc(ref(a, 'users/uA/state/tags'), { ...tagsDoc(), extra: true }));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), { ...deckTombstone(), name: 'leftover' }));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ deletedAt: T })));
  });

  it('SYNC-112 a deck whose duplicatedFrom has 37 characters is denied; 36 is allowed (AC 22)', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ duplicatedFrom: 'x'.repeat(37) })));
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ duplicatedFrom: 'x'.repeat(36) })));
  });

  it('SYNC-112 / SYNC-114 v0.22 (H-711) a deck with cardsEditedAt (timestamp) and sourceFormat manual is allowed', async () => {
    const a = db('uA');
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ cardsEditedAt: T })));
    await assertSucceeds(
      setDoc(
        ref(a, `users/uA/decks/${DECK}`),
        liveDeck({ sourceFormat: 'manual', name: 'New deck', legend: null, main: [{ cardKey: 'gust', name: 'Gust', qty: 1 }] }),
      ),
    );
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ sourceFormat: 'manual', cardsEditedAt: T })));
    // DECK-118 v0.22: the editor's format selector saves 'standard' or '2v2'; 'sealed' is never a deck format.
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ format: '2v2' })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ format: 'sealed' })));
  });

  it('SPEC-006 0.32 DECK-076 (H-1164) a deck stored with the legacy sourceFormat tts still syncs', async () => {
    const a = db('uA');
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ sourceFormat: 'tts' })));
  });

  it('SYNC-112 (H-711) a cardsEditedAt that is not a timestamp, or an unknown sourceFormat, is denied', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ cardsEditedAt: '2026-11-29T10:00:00.000Z' })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ cardsEditedAt: null })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ sourceFormat: 'built' })));
    // a tombstone never carries it (SYNC-018: the set without merge removes every other field)
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), { ...deckTombstone(), cardsEditedAt: T }));
  });

  // H-712: SPEC-010 SYNC-018 (a), (b) v0.22, SYNC-112, AC 94; SPEC-006 DECK-137, DECK-143.
  const vmeta = (n: number, kind: string, extra: Record<string, unknown> = {}) => ({ n, savedAt: '2026-11-29T10:00:00.000Z', kind, ...extra });
  const delta = (i: number) => ({ cardKey: `card ${i}`, zone: 'main', oldQty: 2, newQty: 0, name: `Card ${i}` });
  const older = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ meta: vmeta(count - i, 'edit'), toNext: [delta(i), delta(i + 100)] }));
  const history = (current: Record<string, unknown>, count = 0) => ({ current, older: older(count) });

  it('SYNC-112 DECK-137 AC 94 a deck with a history of 15 versions (current + 14 older) and every version kind is allowed', async () => {
    const a = db('uA');
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: history(vmeta(15, 'edit'), 14) })));
    for (const kind of ['imported', 'added', 'created', 'duplicated', 'forked', 'baseline', 'edit', 'restore']) {
      await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: history(vmeta(1, kind)) })));
    }
    await assertSucceeds(
      setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: history(vmeta(4, 'restore', { restoredFrom: 1 }), 3), cardsEditedAt: T })),
    );
  });

  it('SYNC-112 DECK-137 AC 94 a history with 15 older entries, an unknown kind, or extra keys is denied', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: history(vmeta(16, 'edit'), 15) })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: history(vmeta(1, 'merged')) })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: { ...history(vmeta(1, 'edit')), extra: 1 } })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: { current: vmeta(1, 'edit') } })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: { current: vmeta(1, 'edit'), older: {} } })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: 'v1' })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), { ...deckTombstone(), history: history(vmeta(1, 'edit')) }));
  });

  it('SYNC-112 DECK-143 AC 94 a forked deck: fromName up to 80 characters and forkedFrom { deckId, version } are allowed', async () => {
    const a = db('uA');
    const forked = (fromName: string, forkedFrom: unknown) =>
      liveDeck({ history: history(vmeta(1, 'forked', { fromName })), forkedFrom });
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), forked('x'.repeat(80), { deckId: DECK, version: 2 })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), forked('x'.repeat(81), { deckId: DECK, version: 2 })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), forked('Storm test', { deckId: 'x'.repeat(37), version: 2 })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), forked('Storm test', { deckId: DECK, version: 0 })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), forked('Storm test', { deckId: DECK, version: 1.5 })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), forked('Storm test', { deckId: DECK })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), forked('Storm test', { deckId: DECK, version: 2, at: T })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), forked('Storm test', DECK)));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ history: history(vmeta(1, 'forked', { fromName: 7 })) })));
  });

  it('SYNC-112 deck limits: 151 main entries, a 0- or 81-character name, an unknown format are denied', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ main: Array.from({ length: 151 }, (_, i) => card(i)) })));
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ main: Array.from({ length: 150 }, (_, i) => card(i)) })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ name: '' })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ name: 'x'.repeat(81) })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ format: 'eternal' })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ notes: 'x'.repeat(4001) })));
  });

  it('SYNC-112 / AC 29 a large importRemovedLines list is accepted (no cap)', async () => {
    const lines = Array.from({ length: 2000 }, (_, i) => `${i} Some removed line text here`);
    await assertSucceeds(setDoc(ref(db('uA'), `users/uA/decks/${DECK}`), liveDeck({ importRemovedLines: lines })));
  });

  it('SYNC-112 map caps: 400 tags pass, 401 fail; lastClientVersion over 40 characters fails', async () => {
    const a = db('uA');
    const tags = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`t_${String(i).padStart(6, '0')}`, { deleted: true, updatedAt: T }]));
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/tags'), { ...tagsDoc(), tags: tags(400) }));
    await assertFails(setDoc(ref(a, 'users/uA/state/tags'), { ...tagsDoc(), tags: tags(401) }));
    await assertFails(updateDoc(ref(a, 'users/uA'), { lastClientVersion: 'x'.repeat(41), updatedAt: T, syncedAt: serverTimestamp() }));
  });

  it('SYNC-112 locks map cap (kept at 6000 in v0.22 while old keys may exist): 6000 entries pass, 6001 fail', async () => {
    const a = db('uA');
    const locks = (n: number) =>
      Object.fromEntries(
        Array.from({ length: n }, (_, i) => [
          `0b7c0000-0000-4000-8000-${String(Math.floor(i / 60)).padStart(12, '0')}|card name ${i % 60}`,
          { lockedAt: T, updatedAt: T },
        ]),
      );
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/locks'), { ...locksDoc(), locks: locks(6000) }));
    await assertFails(setDoc(ref(a, 'users/uA/state/locks'), { ...locksDoc(), locks: locks(6001) }));
  });

  it("SYNC-017 v0.18 (H-665) a FieldPath update of name-lock keys (spaces, an apostrophe) with the deleteField() of an old per-deck key is allowed", async () => {
    const a = db('uA');
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/locks'), { ...locksDoc(), locks: { [DECK]: { lockedAt: T, updatedAt: T } } }));
    await assertSucceeds(
      updateDoc(
        ref(a, 'users/uA/state/locks'),
        new FieldPath('locks', `${DECK}|kai'sa, survivor`),
        { lockedAt: T, updatedAt: T },
        new FieldPath('locks', `${DECK}|hextech ray`),
        { lockedAt: T, updatedAt: T },
        new FieldPath('locks', DECK),
        deleteField(),
        new FieldPath('updatedAt'),
        T,
        new FieldPath('syncedAt'),
        serverTimestamp(),
      ),
    );
  });

  it('SPEC-010 AC 96 / SYNC-017 v0.22 the migration write: one update() with `d|<deckId>` and deleteField() of both v0.18 keys is allowed', async () => {
    const a = db('uA');
    await assertSucceeds(
      setDoc(ref(a, 'users/uA/state/locks'), {
        ...locksDoc(),
        locks: { [`${DECK}|hextech ray`]: { lockedAt: T, updatedAt: T }, [`${DECK}|gust`]: { lockedAt: T, updatedAt: T } },
      }),
    );
    await assertSucceeds(
      updateDoc(
        ref(a, 'users/uA/state/locks'),
        new FieldPath('locks', `d|${DECK}`),
        { lockedAt: T, updatedAt: T },
        new FieldPath('locks', `${DECK}|hextech ray`),
        deleteField(),
        new FieldPath('locks', `${DECK}|gust`),
        deleteField(),
        new FieldPath('updatedAt'),
        T,
        new FieldPath('syncedAt'),
        serverTimestamp(),
      ),
    );
    let keys: string[] = [];
    await env.withSecurityRulesDisabled(async (ctx) => {
      keys = Object.keys((await getDoc(doc(ctx.firestore() as unknown as Firestore, 'users/uA/state/locks'))).data()!['locks']);
    });
    expect(keys).toEqual([`d|${DECK}`]);
  });

  it('SPEC-010 AC 97 / SYNC-112 folders caps: 200 folders pass, 201 fail; 6000 placements pass, 6001 fail', async () => {
    const a = db('uA');
    const folders = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`f_${String(i).padStart(6, '0')}`, { deleted: true, updatedAt: T }]));
    const placements = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`f_Bnd001|card ${i}`, { c: { u: 1 }, t: i }]));
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), folders: folders(200) }));
    await assertFails(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), folders: folders(201) }));
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), placements: placements(6000) }));
    await assertFails(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), placements: placements(6001) }));
  });

  it('SYNC-020 / SYNC-112 folders: copiesMigratedAt a timestamp, null or absent; anything else, a missing map or an extra key is denied', async () => {
    const a = db('uA');
    const { copiesMigratedAt: _drop, ...noMigrated } = foldersDoc();
    void _drop;
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), copiesMigratedAt: null }));
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/folders'), noMigrated));
    await assertFails(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), copiesMigratedAt: '2026-11-30' }));
    await assertFails(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), placements: [] }));
    const { placements: _p, ...noPlacements } = foldersDoc();
    void _p;
    await assertFails(setDoc(ref(a, 'users/uA/state/folders'), noPlacements));
    await assertFails(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), cardInbox: {} }));
    await assertFails(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), schemaVersion: 2 }));
  });

  it('SPEC-010 AC 97 / SYNC-020 a folder delete: one update() tombstoning the folder and its placements by FieldPath', async () => {
    const a = db('uA');
    await assertSucceeds(
      updateDoc(
        ref(a, 'users/uA/state/folders'),
        new FieldPath('folders', 'f_Bnd001'),
        { deleted: true, updatedAt: T },
        new FieldPath('placements', "f_Bnd001|kai'sa, survivor"),
        { c: {}, t: 9 },
        new FieldPath('updatedAt'),
        T,
        new FieldPath('syncedAt'),
        serverTimestamp(),
      ),
    );
  });

  it('SPEC-010 AC 98 / SYNC-021 the wishlist: a live entry and a tombstone are allowed, and a FieldPath update of one entry', async () => {
    const a = db('uA');
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/wishlist'), wishlistDoc()));
    await assertSucceeds(
      updateDoc(
        ref(a, 'users/uA/state/wishlist'),
        new FieldPath('entries', 'w_a1B2c3'),
        { cardKey: 'ion arc', printingId: 'OGN-012', anyPrinting: true, want: 3, fromDecks: {}, createdAt: T, updatedAt: T },
        new FieldPath('updatedAt'),
        T,
        new FieldPath('syncedAt'),
        serverTimestamp(),
      ),
    );
  });

  it('SPEC-010 AC 98 / SYNC-112 the wishlist: 2000 entries pass, 2001 fail; an extra key, schemaVersion 2, a client syncedAt or no entries map are denied', async () => {
    const a = db('uA');
    const entries = (n: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`w_${String(i).padStart(6, '0')}`, { deleted: true, updatedAt: T }]));
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/wishlist'), { ...wishlistDoc(), entries: entries(2000) }));
    await assertFails(setDoc(ref(a, 'users/uA/state/wishlist'), { ...wishlistDoc(), entries: entries(2001) }));
    await assertFails(setDoc(ref(a, 'users/uA/state/wishlist'), { ...wishlistDoc(), extra: true }));
    await assertFails(setDoc(ref(a, 'users/uA/state/wishlist'), { ...wishlistDoc(), schemaVersion: 2 }));
    await assertFails(setDoc(ref(a, 'users/uA/state/wishlist'), { ...wishlistDoc(), syncedAt: Timestamp.now() }));
    await assertFails(setDoc(ref(a, 'users/uA/state/wishlist'), { ...wishlistDoc(), entries: [] }));
    const { entries: _e, ...noEntries } = wishlistDoc();
    void _e;
    await assertFails(setDoc(ref(a, 'users/uA/state/wishlist'), noEntries));
  });

  it('SPEC-010 AC 98 / SYNC-111 state/wishlists (an unknown name) is denied', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, 'users/uA/state/wishlists'), wishlistDoc()));
    await assertFails(getDoc(ref(a, 'users/uA/state/wishlists')));
  });

  it('SYNC-018 (a) v0.22 a deck with copies (map) and copiesUpdatedAt (timestamp) is allowed; other types are denied', async () => {
    const a = db('uA');
    const copies = { 'hextech ray': { 'OGN-001a': 2, u: 1 } };
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ copies, copiesUpdatedAt: T })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ copies: [] })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ copies, copiesUpdatedAt: 5 })));
    // A tombstone carries no copies (SYNC-018).
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), { ...deckTombstone(), copies }));
  });

  it('SYNC-018 (h) / SYNC-112 v0.40 AC 130 (H-1521) a deck with copyMarks (a map beside copies) is allowed; other shapes are denied', async () => {
    const a = db('uA');
    const copies = { 'ion arc': { 'OGN-012/298': 2 } };
    const copyMarks = { 'ion arc': { 'OGN-012/298': { f: 1 } } };
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ copies, copyMarks, copiesUpdatedAt: T })));
    // Not a map, empty (SYNC-018 (h): an empty copyMarks is left out), or without copies.
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ copies, copyMarks: [] })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ copies, copyMarks: {} })));
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ copyMarks })));
    // A tombstone carries no copyMarks (SYNC-018).
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), { ...deckTombstone(), copyMarks }));
  });

  // SPEC-010 AC 131 (SYNC-112; H-1543), under the names the AC gives. Its own data: OGN-007 ×3 of printing OGN-007a, 1 foil.
  const AC131 = { copies: { 'OGN-007': { 'OGN-007a': 3 } }, copyMarks: { 'OGN-007': { 'OGN-007a': { f: 1 } } } };
  const many = <V>(n: number, v: V) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`card ${i}`, v]));
  const writeDeck = (fields: Record<string, unknown>) => setDoc(ref(db('uA'), `users/uA/decks/${DECK}`), liveDeck(fields));

  it('SPEC-010 AC 131 / SYNC-112 rules: live deck accepts copyMarks beside copies', async () => {
    await assertSucceeds(writeDeck({ ...AC131, copiesUpdatedAt: T }));
  });

  it('SPEC-010 AC 134 / SYNC-189 (b) rules (H-1559): a mark relabel, an update of state/folders and a set() of the deck with unchanged change times, is allowed', async () => {
    const a = db('uA');
    const key = 'f_Bnd001|gust';
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/folders'), { ...foldersDoc(), placements: { [key]: { c: { 'OGN-169/298': 3 }, t: 1000 } } }));
    await assertSucceeds(
      updateDoc(ref(a, 'users/uA/state/folders'), 'updatedAt', T, 'syncedAt', serverTimestamp(), new FieldPath('placements', key), {
        c: { 'OGN-169/298': 3 },
        t: 1000,
        m: { 'OGN-169/298': { f: 3 } },
      }),
    );
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ copies: AC131.copies, copiesUpdatedAt: T })));
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck({ ...AC131, copiesUpdatedAt: T })));
  });

  it('SPEC-010 AC 131 / SYNC-112 rules: live deck rejects copyMarks without copies', async () => {
    await assertFails(writeDeck({ copyMarks: AC131.copyMarks }));
  });

  it('SPEC-010 AC 131 / SYNC-112 rules: live deck rejects an empty copyMarks', async () => {
    await assertFails(writeDeck({ copies: AC131.copies, copyMarks: {}, copiesUpdatedAt: T }));
  });

  it('SPEC-010 AC 131 / SYNC-112 rules: live deck rejects copyMarks over 150 entries', async () => {
    const copies = many(150, { 'OGN-007a': 1 });
    await assertSucceeds(writeDeck({ copies, copyMarks: many(150, { 'OGN-007a': { f: 1 } }), copiesUpdatedAt: T }));
    await assertFails(writeDeck({ copies, copyMarks: many(151, { 'OGN-007a': { f: 1 } }), copiesUpdatedAt: T }));
  });

  it('SYNC-014 / SYNC-034 a FieldPath update with deleteField() is allowed', async () => {
    const a = db('uA');
    await assertSucceeds(
      updateDoc(
        ref(a, 'users/uA/state/collection'),
        new FieldPath('cards', "kai'sa, survivor"),
        { q: 1, t: 5, p: {} },
        new FieldPath('cards', 'hextech ray'),
        deleteField(),
        'updatedAt',
        T,
        'syncedAt',
        serverTimestamp(),
      ),
    );
  });

  it('SPEC-010 AC 115 / SYNC-114 v0.31: a collection whose cards carry m (a printing key and a u key) is allowed as set() and as a one-card update(); user B is still denied', async () => {
    // SYNC-013 v0.31 (SPEC-003 IMP-083): foil and promo marks per copy key; invented counts on the live printing OGN-007a/298.
    const a = db('uA');
    const cards = {
      'fury rune': { q: 3, t: 10, p: { 'OGN-007a/298': 3 }, m: { 'OGN-007a/298': { f: 1 } } },
      gust: { q: 1, t: 10, p: {}, m: { u: { p: 1 } } },
    };
    await assertSucceeds(setDoc(ref(a, 'users/uA/state/collection'), { ...collectionDoc(), cards }));
    await assertSucceeds(
      updateDoc(
        ref(a, 'users/uA/state/collection'),
        new FieldPath('cards', 'fury rune'),
        { q: 1, t: 11, p: { 'OGN-007a/298': 1 }, m: { 'OGN-007a/298': { f: 1 } } },
        'updatedAt',
        T,
        'syncedAt',
        serverTimestamp(),
      ),
    );
    const b = db('uB');
    await assertFails(setDoc(ref(b, 'users/uA/state/collection'), { ...collectionDoc(), cards }));
    await assertFails(
      updateDoc(ref(b, 'users/uA/state/collection'), new FieldPath('cards', 'gust'), { q: 1, t: 12, p: {}, m: { u: { fp: 1 } } }, 'updatedAt', T, 'syncedAt', serverTimestamp()),
    );
  });

  it('SYNC-012 the account document keeps its createdAt on update', async () => {
    const a = db('uA');
    await assertSucceeds(updateDoc(ref(a, 'users/uA'), { lastClientVersion: 'web-0.0.1', updatedAt: T, syncedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(a, 'users/uA'), { createdAt: Timestamp.now(), updatedAt: T, syncedAt: serverTimestamp() }));
  });
});

describe('SYNC-187 (b) the account showPrices switch (H-1513; SPEC-021 PRICE-080)', () => {
  const upd = (f: Firestore, fields: Record<string, unknown>) =>
    updateDoc(ref(f, 'users/uA'), { ...fields, updatedAt: T, syncedAt: serverTimestamp() });

  it('SYNC-187 (b) / PRICE-080: the owner may set showPrices to false or true, and remove it', async () => {
    const a = db('uA');
    await assertSucceeds(upd(a, { showPrices: false }));
    await assertSucceeds(upd(a, { showPrices: true }));
    await assertSucceeds(upd(a, { showPrices: deleteField() }));
  });

  it('SPEC-010 AC 132 / SYNC-187 (b): a non-bool showPrices ("no", "off", 0), another user writing it, and a create carrying it are denied', async () => {
    await assertFails(upd(db('uA'), { showPrices: 'no' }));
    await assertFails(upd(db('uA'), { showPrices: 'off' }));
    await assertFails(upd(db('uA'), { showPrices: 0 }));
    await assertFails(upd(db('uB'), { showPrices: false }));
    await assertFails(
      setDoc(ref(db('uC'), 'users/uC'), { schemaVersion: 1, createdAt: T, updatedAt: T, syncedAt: serverTimestamp(), lastClientVersion: 'web-1', showPrices: false }),
    );
  });
});

describe('SYNC-187 (b) with SYNC-188: both optional account fields in one update (H-1543)', () => {
  const upd = (fields: Record<string, unknown>) =>
    updateDoc(ref(db('uA'), 'users/uA'), { ...fields, updatedAt: T, syncedAt: serverTimestamp() });

  it('SPEC-010 AC 129, AC 132: lastSeenRelease and showPrices in one update() are allowed and stored; a wrong type of either denies both', async () => {
    await assertFails(upd({ lastSeenRelease: '1.0.0', showPrices: false }));
    await assertFails(upd({ lastSeenRelease: '0.0.12', showPrices: 'no' }));
    await assertSucceeds(upd({ lastSeenRelease: '0.0.12', showPrices: false }));
    expect((await getDoc(ref(db('uA'), 'users/uA'))).data()).toMatchObject({ lastSeenRelease: '0.0.12', showPrices: false });
  });
});

describe('SYNC-171 (f) the account username fields are function-only (v0.27, H-831; AC 105)', () => {
  const upd = (f: Firestore, fields: Record<string, unknown>) =>
    updateDoc(ref(f, 'users/uA'), { ...fields, updatedAt: T, syncedAt: serverTimestamp() });
  const asAdmin = (fields: Record<string, unknown>) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(ref(ctx.firestore() as unknown as Firestore, 'users/uA'), fields);
    });

  it("AC 105 / SYNC-171 (f) uA adding a username (even a valid 'RJ Smith') is denied", async () => {
    await assertFails(upd(db('uA'), { username: 'RJ Smith' }));
    await assertFails(upd(db('uA'), { username: 'Hacker' }));
  });

  it('AC 105 / SYNC-171 (f) uA changing its username to Hacker, or removing it, is denied', async () => {
    await asAdmin({ username: 'RJ Smith' });
    const a = db('uA');
    await assertFails(upd(a, { username: 'Hacker' }));
    await assertFails(upd(a, { username: 'rj smith' })); // a case change too: only claimUsername renames
    await assertFails(upd(a, { username: deleteField() }));
  });

  it('AC 105 / SYNC-171 (f) uA setting, changing or removing usernameReleased is denied', async () => {
    const a = db('uA');
    await assertFails(upd(a, { usernameReleased: 'rj smith' }));
    await asAdmin({ usernameReleased: 'rj smith' });
    await assertFails(upd(a, { usernameReleased: 'other' }));
    await assertFails(upd(a, { usernameReleased: deleteField() }));
  });

  it('AC 105 / SYNC-171 (f) an update of only lastClientVersion, updatedAt and syncedAt with the username unchanged is allowed (also with usernameReleased, and with a legacy v0.14 name)', async () => {
    const a = db('uA');
    const build = (v: string) => upd(a, { lastClientVersion: v });
    await assertSucceeds(build('web-prod-1'));
    await asAdmin({ username: 'RJ Smith' });
    await assertSucceeds(build('web-prod-2'));
    await assertSucceeds(upd(a, { username: 'RJ Smith' })); // written back unchanged
    await asAdmin({ username: deleteField(), usernameReleased: 'rj smith' });
    await assertSucceeds(build('web-prod-3'));
    await asAdmin({ username: 'Squad 😀', usernameReleased: deleteField() }); // a v0.14 name with an emoji
    await assertSucceeds(build('web-prod-4'));
  });

  it('AC 105 / SYNC-156 a username or usernameReleased on the create of users/uA is denied', async () => {
    await env.clearFirestore();
    await assertFails(setDoc(ref(db('uA'), 'users/uA'), { ...account(), username: 'RJ Smith' }));
    await assertFails(setDoc(ref(db('uA'), 'users/uA'), { ...account(), usernameReleased: 'RJ Smith' }));
    await assertSucceeds(setDoc(ref(db('uA'), 'users/uA'), account()));
  });

  it('SYNC-110 another user cannot touch uA’s username', async () => {
    await assertFails(upd(db('uB'), { username: 'Mallory' }));
  });
});

describe("SYNC-188 / SYNC-114 v0.39 the account's lastSeenRelease (H-1507; SPEC-010 AC 129)", () => {
  const upd = (f: Firestore, fields: Record<string, unknown>) =>
    updateDoc(ref(f, 'users/uA'), { ...fields, updatedAt: T, syncedAt: serverTimestamp() });

  it("AC 129 / SYNC-114 v0.39 allowed: a create with lastSeenRelease '0.0.7' and a create without it", async () => {
    await env.clearFirestore();
    await assertSucceeds(setDoc(ref(db('uA'), 'users/uA'), { ...account(), lastSeenRelease: '0.0.7' }));
    await assertSucceeds(setDoc(ref(db('uB'), 'users/uB'), account()));
  });

  it("AC 129 / SYNC-114 v0.39 allowed: an update() setting '0.0.12', and an update() of only lastClientVersion on a document that holds lastSeenRelease", async () => {
    const a = db('uA');
    await assertSucceeds(upd(a, { lastSeenRelease: '0.0.12' }));
    await assertSucceeds(upd(a, { lastClientVersion: 'web-prod-1234567' }));
    expect((await getDoc(ref(a, 'users/uA'))).data()?.['lastSeenRelease']).toBe('0.0.12');
  });

  it("AC 129 / SYNC-114 v0.39 denied: '1.0.0', '0.0.07', '0.0.0', '', the number 7 and a 17-character string, on update and on create", async () => {
    const bad: unknown[] = ['1.0.0', '0.0.07', '0.0.0', '', 7, '0.0.' + '1'.repeat(13)];
    expect(('0.0.' + '1'.repeat(13)).length).toBe(17);
    for (const v of bad) await assertFails(upd(db('uA'), { lastSeenRelease: v }));
    await env.clearFirestore();
    for (const v of bad) await assertFails(setDoc(ref(db('uA'), 'users/uA'), { ...account(), lastSeenRelease: v }));
  });

  it('AC 129 / SYNC-114 v0.39 a 16-character value is the longest allowed', async () => {
    const v = '0.0.' + '1'.repeat(12);
    expect(v.length).toBe(16);
    await assertSucceeds(upd(db('uA'), { lastSeenRelease: v }));
  });

  it('AC 129 / SYNC-110 user B setting lastSeenRelease on users/A is denied', async () => {
    await assertFails(upd(db('uB'), { lastSeenRelease: '0.0.7' }));
  });
});

describe('SYNC-171 (a) usernames/ is closed to clients (v0.27, H-831; AC 105)', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(ref(ctx.firestore() as unknown as Firestore, 'usernames/rj smith'), { uid: 'uA', name: 'RJ Smith', claimedAt: T });
    });
  });

  for (const who of ['uA', 'uB']) {
    it(`AC 105 ${who} cannot get, list, create, update or delete usernames/rj smith`, async () => {
      const f = db(who);
      await assertFails(getDoc(ref(f, 'usernames/rj smith')));
      await assertFails(getDocs(collection(f, 'usernames')));
      await assertFails(getDocs(query(collection(f, 'usernames'), where('uid', '==', who))));
      await assertFails(setDoc(ref(f, 'usernames/kai'), { uid: who, name: 'Kai', claimedAt: T }));
      await assertFails(updateDoc(ref(f, 'usernames/rj smith'), { uid: who }));
      await assertFails(deleteDoc(ref(f, 'usernames/rj smith')));
    });
  }

  it('AC 105 signed out: no read either', async () => {
    await assertFails(getDoc(ref(db(null), 'usernames/rj smith')));
  });
});

describe('H-183 string.size() unit', () => {
  it('H-183 which unit string.size() counts: probed on lastClientVersion (≤ 40) with 😀 × 15 and × 25 (code points 15 / 25, UTF-16 30 / 50, UTF-8 60 / 100)', async () => {
    // Since v0.16 no name the username pattern allows can exceed 80 in any unit, so the probe moved to the 40 cap.
    const probe = async (n: number) => {
      try {
        await assertSucceeds(
          updateDoc(ref(db('uA'), 'users/uA'), { lastClientVersion: '\u{1F600}'.repeat(n), updatedAt: T, syncedAt: serverTimestamp() }),
        );
        return true;
      } catch {
        return false;
      }
    };
    const r15 = await probe(15);
    const r25 = await probe(25);
    const unit = r25 ? 'code points' : r15 ? 'UTF-16 units' : 'UTF-8 bytes';
    console.log(`[H-183] Firestore rules string.size() counts ${unit} (15 emoji: ${r15}, 25 emoji: ${r25})`);
    expect(unit).toBe(SIZE_UNIT);
  });
});

/** Recorded by the H-183 probe above against the Firestore emulator (H-176, 2026-11-25; re-run on lastClientVersion in H-213): UTF-16 units. Production is unverified. */
const SIZE_UNIT = 'UTF-16 units';

describe('SYNC-192 / SPEC-010 AC 144 picked cards users/{uid}/profile/cards (H-1892)', () => {
  const CARDS = 'users/uA/profile/cards';
  const pick = (n: number, over: Record<string, unknown> = {}) => ({ cardKey: `card ${n}`, printingId: `OGN-00${n}`, ...over });
  const cardsDoc = (cards: unknown = [pick(1)], over: Record<string, unknown> = {}) => ({ ...meta(), cards, ...over });
  const store = (data: Record<string, unknown>) =>
    env.withSecurityRulesDisabled(async (ctx) => setDoc(ref(ctx.firestore() as unknown as Firestore, CARDS), data));
  const stored = () => store({ ...cardsDoc(), syncedAt: T });
  /** Refused as a create and as an update. */
  async function refused(data: Record<string, unknown>, what: string): Promise<void> {
    await env.clearFirestore();
    await seed();
    await expect(assertFails(setDoc(ref(db('uA'), CARDS), data)), `create: ${what}`).resolves.toBeDefined();
    await stored();
    await expect(assertFails(setDoc(ref(db('uA'), CARDS), data)), `update: ${what}`).resolves.toBeDefined();
  }

  it('AC 144 the owner gets it, also when it does not exist, and creates and updates it with 0 to 3 cards', async () => {
    const a = db('uA');
    await assertSucceeds(getDoc(ref(a, CARDS)));
    for (const cards of [[], [pick(1)], [pick(1), pick(2)], [pick(1), pick(2), pick(3)]]) {
      await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(ref(ctx.firestore() as unknown as Firestore, CARDS)));
      await assertSucceeds(setDoc(ref(a, CARDS), cardsDoc(cards)));
      await assertSucceeds(setDoc(ref(a, CARDS), cardsDoc(cards)));
    }
    await assertSucceeds(getDoc(ref(a, CARDS)));
  });

  it('AC 144 the longest ids pass: 200 and 40 characters', async () => {
    const longest = pick(1, { cardKey: 'x'.repeat(200), printingId: 'x'.repeat(40) });
    await assertSucceeds(setDoc(ref(db('uA'), CARDS), cardsDoc([longest, longest, longest])));
  });

  it('AC 144 four cards, or cards that are not a list, are denied', async () => {
    await refused(cardsDoc([pick(1), pick(2), pick(3), pick(4)]), 'four');
    for (const cards of [null, 'card 1', 1, {}, { 0: pick(1) }]) await refused(cardsDoc(cards), JSON.stringify(cards));
  });

  it('AC 144 a bad entry is denied in each of the three places', async () => {
    const bad: unknown[] = [
      null,
      'card 1',
      7,
      {},
      { cardKey: 'card 1' },
      { printingId: 'OGN-001' },
      pick(1, { note: 'x' }),
      pick(1, { cardKey: '' }),
      pick(1, { cardKey: 'x'.repeat(201) }),
      pick(1, { cardKey: 7 }),
      pick(1, { cardKey: null }),
      pick(1, { printingId: '' }),
      pick(1, { printingId: 'x'.repeat(41) }),
      pick(1, { printingId: 12 }),
      pick(1, { printingId: ['OGN-001'] }),
    ];
    const a = db('uA');
    for (const entry of bad) {
      for (const place of [0, 1, 2]) {
        const cards: unknown[] = [pick(1), pick(2), pick(3)];
        cards[place] = entry;
        await expect(assertFails(setDoc(ref(a, CARDS), cardsDoc(cards))), `${place}: ${JSON.stringify(entry)}`).resolves.toBeDefined();
      }
      await refused(cardsDoc([entry]), JSON.stringify(entry));
    }
  }, 60_000);

  it('AC 144 an extra or missing document key, schemaVersion 2, a wrong updatedAt or a client-set syncedAt is denied', async () => {
    await refused(cardsDoc([pick(1)], { note: 'x' }), 'extra key');
    for (const key of ['schemaVersion', 'updatedAt', 'syncedAt', 'cards']) {
      const d: Record<string, unknown> = cardsDoc();
      delete d[key];
      await refused(d, `no ${key}`);
    }
    await refused(cardsDoc([pick(1)], { schemaVersion: 2 }), 'schemaVersion 2');
    await refused(cardsDoc([pick(1)], { updatedAt: 'now' }), 'updatedAt');
    await refused(cardsDoc([pick(1)], { syncedAt: T }), 'syncedAt');
    // An update of single fields is checked as the whole document.
    await assertFails(updateDoc(ref(db('uA'), CARDS), { note: 'x', syncedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref(db('uA'), CARDS), { cards: [], syncedAt: serverTimestamp() }));
  });

  it('AC 144 the owner can not delete or list it, nor use another document under profile', async () => {
    await stored();
    const a = db('uA');
    await assertFails(deleteDoc(ref(a, CARDS)));
    await assertFails(getDocs(collection(a, 'users/uA/profile')));
    await assertFails(getDoc(ref(a, 'users/uA/profile/other')));
    await assertFails(setDoc(ref(a, 'users/uA/profile/other'), cardsDoc()));
  });

  it('AC 144 another user, friend or not, and a signed-out client can not get, list, create, update or delete it', async () => {
    for (const friend of [false, true]) {
      if (friend) {
        await env.withSecurityRulesDisabled(async (ctx) => {
          const f = ctx.firestore() as unknown as Firestore;
          await setDoc(ref(f, 'users/uA/friends/uB'), { username: 'Bo', since: T });
          await setDoc(ref(f, 'users/uB/friends/uA'), { username: 'Al', since: T });
        });
      }
      for (const uid of ['uB', null]) {
        const f = db(uid);
        await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(ref(ctx.firestore() as unknown as Firestore, CARDS)));
        await assertFails(setDoc(ref(f, CARDS), cardsDoc()));
        await stored();
        await assertFails(getDoc(ref(f, CARDS)));
        await assertFails(getDocs(collection(f, 'users/uA/profile')));
        await assertFails(setDoc(ref(f, CARDS), cardsDoc()));
        await assertFails(updateDoc(ref(f, CARDS), { cards: [], syncedAt: serverTimestamp() }));
        await assertFails(deleteDoc(ref(f, CARDS)));
      }
    }
  });

  it('AC 144 / SYNC-113 it can not be created while the account does not exist; in one batch with the account it can', async () => {
    await env.clearFirestore();
    const a = db('uA');
    await assertFails(setDoc(ref(a, CARDS), cardsDoc()));
    const batch = writeBatch(a);
    batch.set(ref(a, 'users/uA'), account());
    batch.set(ref(a, CARDS), cardsDoc());
    await assertSucceeds(batch.commit());
  });
});

describe('SYNC-113 creates need the account document', () => {
  beforeEach(async () => {
    await env.clearFirestore();
  });

  it('SYNC-113 creating a deck or state document while users/A does not exist is denied (AC 28)', async () => {
    const a = db('uA');
    await assertFails(setDoc(ref(a, `users/uA/decks/${DECK}`), liveDeck()));
    await assertFails(setDoc(ref(a, 'users/uA/state/collection'), collectionDoc()));
  });

  it('SYNC-110 user B cannot create any of user A documents on an empty path (true creates)', async () => {
    const b = db('uB');
    for (const p of PATHS) await assertFails(setDoc(ref(b, p), VALID[p]()));
    // B cannot create them even inside a batch that also creates users/uA
    const batch = writeBatch(b);
    batch.set(ref(b, 'users/uA'), account());
    batch.set(ref(b, `users/uA/decks/${DECK}`), liveDeck());
    await assertFails(batch.commit());
  });

  it('SYNC-112 a deck tombstone can be created (a deck deleted before its first push) once the account exists', async () => {
    const a = db('uA');
    await assertSucceeds(setDoc(ref(a, 'users/uA'), account()));
    await assertSucceeds(setDoc(ref(a, `users/uA/decks/${DECK}`), deckTombstone()));
    await assertFails(
      setDoc(ref(a, 'users/uA/decks/0b7c0000-0000-4000-8000-000000000002'), { ...deckTombstone(), updatedAt: ts('2026-11-23T11:00:00Z') }),
    );
  });

  it('SYNC-113 the same creates are allowed in a batch that also creates users/A (first sign-in, SYNC-050)', async () => {
    const a = db('uA');
    const batch = writeBatch(a);
    batch.set(ref(a, 'users/uA'), account());
    batch.set(ref(a, 'users/uA/state/collection'), collectionDoc());
    batch.set(ref(a, 'users/uA/state/tags'), tagsDoc());
    batch.set(ref(a, 'users/uA/state/locks'), locksDoc());
    batch.set(ref(a, 'users/uA/state/folders'), foldersDoc());
    batch.set(ref(a, `users/uA/decks/${DECK}`), liveDeck());
    await assertSucceeds(batch.commit());
  });

  it('SYNC-098 after deletion the owner can delete everything, and an update of a missing document fails', async () => {
    await seed();
    const a = db('uA');
    for (const p of PATHS) await assertSucceeds(deleteDoc(ref(a, p)));
    await assertFails(updateDoc(ref(a, 'users/uA/state/collection'), { updatedAt: T, syncedAt: serverTimestamp() }));
    let left = -1;
    await env.withSecurityRulesDisabled(async (ctx) => {
      left = (await getDocs(collection(ctx.firestore() as unknown as Firestore, 'users/uA/decks'))).size;
    });
    expect(left).toBe(0);
  });
});
