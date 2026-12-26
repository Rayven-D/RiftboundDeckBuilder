// SPEC-018 Friends and Visibility 0.2, sections E and F (H-860): `getFriendView` on the emulators.
// FRND-050…057, FRND-060…066; ACs 9, 10, 11, 12, 16, 17 and 19. Every case checks the serialized response, so a hidden
// deck, folder or card is shown never to leave the server (FRND-063).
import { DocumentReference, Timestamp } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendCallReply } from '../../shared/friends';
import type { FriendView } from '../../shared/friend-view';
import type { ClaimUsernameReply } from '../../shared/username';
import { readFriendView } from '../src/friend-view';
import { adminDb, call, clearEmulators, seedAccount, signUp } from './emulator';

interface User {
  uid: string;
  idToken: string;
}

async function user(name?: string): Promise<User> {
  const u = await signUp();
  await seedAccount(u.uid);
  if (name !== undefined) {
    const r = await call<ClaimUsernameReply>('claimUsername', { username: name }, u.idToken);
    expect(r.status).toBe(200);
  }
  return u;
}

async function befriend(a: User, b: User, bName: string): Promise<void> {
  expect((await call<FriendCallReply>('sendFriendRequest', { username: bName }, a.idToken)).status).toBe(200);
  expect((await call<FriendCallReply>('acceptFriendRequest', { fromUid: a.uid }, b.idToken)).status).toBe(200);
}

const view = (u: User, friendUid: unknown) => call<FriendView>('getFriendView', { friendUid }, u.idToken);

/**
 * The answer as text, to search for what must not be in it. Its own `uid` and `asOf` are checked and left out: the
 * emulator's uids are random letters and can spell a searched word ("gust" in FvrGUgUst…).
 */
function searchable(v: FriendView, friendUid: string): string {
  const { uid, asOf, ...rest } = v;
  expect(uid).toBe(friendUid);
  expect(asOf).toBe(new Date(asOf).toISOString());
  return JSON.stringify(rest);
}

const db = () => adminDb();
const ts = (iso: string) => Timestamp.fromDate(new Date(iso));
const T = ts('2026-12-01T10:00:00Z');
const meta = { schemaVersion: 1, updatedAt: T, syncedAt: T };

const JINX = '11111111-1111-4111-8111-111111111111';
const KENNEN = '22222222-2222-4222-8222-222222222222';
const BINDER = 'f_Trade1';

function deckDoc(name: string, cards: { main?: [string, string, number][]; legend?: [string, string] }, copies: Record<string, Record<string, number>>, updated = '2026-12-01T10:00:00Z') {
  return {
    ...meta,
    updatedAt: ts(updated),
    createdAt: T,
    deletedAt: null,
    name,
    format: 'standard',
    source: { kind: 'user', text: 'secret source text', url: 'https://example.com/secret' },
    sourceFormat: 'plain-text',
    notes: 'secret deck notes',
    catalogVersion: 'v1',
    legend: cards.legend ? { cardKey: cards.legend[0], name: cards.legend[1], qty: 1 } : null,
    champion: null,
    main: (cards.main ?? []).map(([cardKey, name, qty]) => ({ cardKey, name, qty })),
    sideboard: [],
    runes: [],
    battlefields: [],
    copies,
    copiesUpdatedAt: T,
    history: { current: { n: 1, savedAt: '2026-12-01T10:00:00.000Z', kind: 'created' }, older: [] },
  };
}

/**
 * B's account (SPEC-010 cloud shapes): Ion Arc ×3 (OGN-012; 1 in Card Inbox, 2 held by Jinx Aggro), Gust ×5 (OGN-020;
 * 4 in the folder Trade binder, 1 in Card Inbox), Hextech Ray ×2 in two printings (OGN-030, OGN-030a; held by Jinx
 * Aggro, which lists it ×3), Kennen Tempo locked (holds the Legend), a wishlist with Hextech Ray (Any) and Gust.
 */
async function seedB(uid: string, hidden: { decks?: string[]; folders?: string[]; cards?: string[] } = {}, extra: { sharingSchema?: number; badDeck?: boolean } = {}): Promise<void> {
  const state = db().collection('users').doc(uid).collection('state');
  const decks = db().collection('users').doc(uid).collection('decks');
  await state.doc('collection').set({
    ...meta,
    catalogVersion: 'v1',
    cards: {
      'ion arc': { q: 3, t: 1, p: { 'OGN-012': 3 } },
      gust: { q: 5, t: 1, p: { 'OGN-020': 5 } },
      'hextech ray': { q: 2, t: 1, p: { 'OGN-030': 1, 'OGN-030a': 1 } },
      kennen: { q: 1, t: 1, p: { 'OGN-100': 1 } },
      removed: { q: 0, t: 1, p: {} },
    },
  });
  await state.doc('folders').set({
    ...meta,
    copiesMigratedAt: T,
    folders: { [BINDER]: { name: 'Trade binder', icon: 'binder', useForDecks: false, createdAt: T, updatedAt: T } },
    placements: { [`${BINDER}|gust`]: { c: { 'OGN-020': 4 }, t: 1 } },
  });
  await state.doc('locks').set({ ...meta, locks: { [`d|${KENNEN}`]: { lockedAt: T, updatedAt: T } } });
  await state.doc('tags').set({
    ...meta,
    tags: { t_secret: { label: 'secret tag', key: 'secret tag', colour: null, excludeFromDecks: true, createdAt: T, updatedAt: T } },
    assignments: { 'p:OGN-012': { a: ['t_secret'], t: 1 } },
  });
  await state.doc('wishlist').set({
    ...meta,
    entries: {
      w_hexray: { cardKey: 'hextech ray', printingId: 'OGN-030', anyPrinting: true, want: 1, fromDecks: { [JINX]: 1 }, createdAt: T, updatedAt: T },
      w_gust01: { cardKey: 'gust', printingId: 'OGN-020', anyPrinting: false, want: 2, fromDecks: {}, createdAt: ts('2026-12-02T10:00:00Z'), updatedAt: T },
      w_gone01: { deleted: true, updatedAt: T },
    },
  });
  const map = (ids: string[] | undefined) => Object.fromEntries((ids ?? []).map((id) => [id, { h: true, t: 1 }]));
  await state.doc('sharing').set({
    ...meta,
    schemaVersion: extra.sharingSchema ?? 1,
    hiddenDecks: map(hidden.decks),
    hiddenFolders: map(hidden.folders),
    hiddenCards: map(hidden.cards),
  });
  await decks.doc(JINX).set(
    deckDoc(
      'Jinx Aggro',
      { main: [['ion arc', 'Ion Arc', 2], ['hextech ray', 'Hextech Ray', 3]] },
      { 'ion arc': { 'OGN-012': 2 }, 'hextech ray': { 'OGN-030': 1, 'OGN-030a': 1 } },
      '2026-12-03T10:00:00Z',
    ),
  );
  await decks.doc(KENNEN).set(
    { ...deckDoc('Kennen Tempo', { legend: ['kennen', 'Kennen, Heart of the Tempest'] }, { kennen: { 'OGN-100': 1 } }), ...(extra.badDeck ? { schemaVersion: 2 } : {}) },
  );
  await decks.doc('33333333-3333-4333-8333-333333333333').set({ ...meta, createdAt: T, deletedAt: T });
}

async function pair(): Promise<{ a: User; b: User }> {
  const a = await user('RJ Smith');
  const b = await user('Zoë');
  await befriend(a, b, 'Zoë');
  return { a, b };
}

beforeEach(async () => {
  await clearEmulators();
});

describe('FRND-050…057 / FRND-062 what a friend sees', () => {
  it('FRND-062 nothing hidden: collection, folders, decks (order, lock, held copies), wishlist; only contract fields', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    const r = await view(a, b.uid);
    expect(r.status).toBe(200);
    const v = r.body.result!;
    expect(Object.keys(v).sort()).toEqual(['asOf', 'collection', 'decks', 'folders', 'partial', 'uid', 'username', 'wishlist']);
    expect(v.uid).toBe(b.uid);
    expect(v.username).toBe('Zoë');
    expect(v.partial).toBe(false);
    expect(v.collection).toEqual({
      'ion arc': { 'OGN-012': 3 },
      gust: { 'OGN-020': 5 },
      'hextech ray': { 'OGN-030': 1, 'OGN-030a': 1 },
      kennen: { 'OGN-100': 1 },
    });
    expect(v.folders).toEqual([{ id: BINDER, name: 'Trade binder', icon: 'binder', placements: { gust: { 'OGN-020': 4 } } }]);
    // OWN-005: the newer Jinx Aggro first; the deleted deck never.
    expect(v.decks.map((d) => [d.name, d.locked, d.hiddenCount])).toEqual([
      ['Jinx Aggro', false, 0],
      ['Kennen Tempo', true, 0],
    ]);
    expect(Object.keys(v.decks[0]).sort()).toEqual(
      ['battlefields', 'champion', 'copies', 'format', 'hiddenCount', 'id', 'legend', 'locked', 'main', 'name', 'runes', 'sideboard'].sort(),
    );
    // FRND-055: Recently added first; no fromDecks, no dates, no tombstone.
    expect(v.wishlist).toEqual([
      { id: 'w_gust01', cardKey: 'gust', printingId: 'OGN-020', anyPrinting: false, want: 2 },
      { id: 'w_hexray', cardKey: 'hextech ray', printingId: 'OGN-030', anyPrinting: true, want: 1 },
    ]);
  });

  it('FRND-057 / FRND-063 never sent: notes, source, history, tags, useForDecks, fromDecks, timestamps, the sharing document', async () => {
    const { a, b } = await pair();
    await seedB(b.uid, { cards: ['nothing-real'] });
    const json = searchable((await view(a, b.uid)).body.result!, b.uid);
    for (const s of ['secret', 'useForDecks', 'fromDecks', 'history', 'notes', 'source', 'createdAt', 'updatedAt', 'syncedAt', 'lockedAt', 'hiddenCards', 'nothing-real', 'excludeFromDecks', 't_secret']) {
      expect(json).not.toContain(s);
    }
  });

  it('FRND-062 v0.3.4 / AC 29 (H-1521) no marks: the collection m, a placement m and a deck copyMarks never reach the friend', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    const state = db().collection('users').doc(b.uid).collection('state');
    // 1 foil Ion Arc in Card Inbox and 1 in Jinx Aggro; 2 foil Gust in the Trade binder (SPEC-015 COPY-108).
    await state.doc('collection').update({
      'cards.ion arc': { q: 3, t: 2, p: { 'OGN-012': 3 }, m: { 'OGN-012': { f: 2 } } },
      'cards.gust': { q: 5, t: 2, p: { 'OGN-020': 5 }, m: { 'OGN-020': { f: 1, p: 1 } } },
    });
    await state.doc('folders').update({ [`placements.${BINDER}|gust`]: { c: { 'OGN-020': 4 }, t: 2, m: { 'OGN-020': { f: 1, p: 1 } } } });
    await db().collection('users').doc(b.uid).collection('decks').doc(JINX).update({ copyMarks: { 'ion arc': { 'OGN-012': { f: 1 } } } });
    const r = await view(a, b.uid);
    expect(r.status).toBe(200);
    const json = JSON.stringify(r.body.result);
    expect(json).not.toMatch(/"m":|"copyMarks"|"marks"|"placementMarks"|"f":|"fp":/);
    // The counts are unchanged by the marks (FRND-050).
    const v = r.body.result!;
    expect(v.collection['ion arc']).toEqual({ 'OGN-012': 3 });
    expect(v.folders[0].placements).toEqual({ gust: { 'OGN-020': 4 } });
    expect(v.decks[0].copies['ion arc']).toEqual({ 'OGN-012': 2 });
  });

  it('FRND-041 / FRND-050 / FRND-052 / AC 9 hidden deck: Ion Arc ×1 (Card Inbox), the deck id and name are nowhere in the response', async () => {
    const { a, b } = await pair();
    await seedB(b.uid, { decks: [JINX] });
    const r = await view(a, b.uid);
    const v = r.body.result!;
    expect(v.collection['ion arc']).toEqual({ 'OGN-012': 1 });
    // Hextech Ray's two copies were held only by the hidden deck.
    expect(v.collection['hextech ray']).toBeUndefined();
    expect(v.decks.map((d) => d.name)).toEqual(['Kennen Tempo']);
    const json = JSON.stringify(v);
    expect(json).not.toContain(JINX);
    expect(json).not.toContain('Jinx Aggro');
  });

  it('FRND-042 / FRND-051 / AC 10 hidden folder: Gust ×1 in Card Inbox, no Trade binder in the response', async () => {
    const { a, b } = await pair();
    await seedB(b.uid, { folders: [BINDER] });
    const v = (await view(a, b.uid)).body.result!;
    expect(v.collection['gust']).toEqual({ 'OGN-020': 1 });
    expect(v.folders).toEqual([]);
    const json = JSON.stringify(v);
    expect(json).not.toContain('Trade binder');
    expect(json).not.toContain(BINDER);
  });

  it('FRND-043 / FRND-053 / FRND-055 / AC 11 hidden card: no Hextech Ray anywhere, Jinx Aggro shows 3 cards hidden', async () => {
    const { a, b } = await pair();
    await seedB(b.uid, { cards: ['hextech ray'] });
    const v = (await view(a, b.uid)).body.result!;
    const jinx = v.decks.find((d) => d.id === JINX)!;
    expect(jinx.main).toEqual([{ cardKey: 'ion arc', name: 'Ion Arc', qty: 2 }]);
    expect(jinx.copies).toEqual({ 'ion arc': { 'OGN-012': 2 } });
    expect(jinx.hiddenCount).toBe(3);
    expect(v.wishlist.map((e) => e.cardKey)).toEqual(['gust']);
    const json = JSON.stringify(v).toLowerCase();
    expect(json).not.toContain('hextech ray');
    expect(json).not.toContain('ogn-030');
  });

  it('FRND-044 / FRND-052 / FRND-054 / AC 12 hide and lock independent: a locked visible deck keeps its lock; hidden, it is gone', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    expect((await view(a, b.uid)).body.result!.decks.find((d) => d.id === KENNEN)?.locked).toBe(true);
    await seedB(b.uid, { decks: [KENNEN] });
    const v = (await view(a, b.uid)).body.result!;
    expect(v.decks.map((d) => d.id)).toEqual([JINX]);
    // The locked deck's held Legend copy doesn't count either (FRND-050).
    expect(v.collection['kennen']).toBeUndefined();
  });

  it('FRND-065 writes nothing; a shown-again tombstone (h: false) hides nothing', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    await db().collection('users').doc(b.uid).collection('state').doc('sharing').update({ hiddenDecks: { [JINX]: { h: false, t: 2 } } });
    const snapshot = async () =>
      JSON.stringify(
        await Promise.all(
          [a.uid, b.uid].map(async (u) => {
            const ref = db().collection('users').doc(u);
            const subs = await Promise.all(['state', 'decks', 'friends'].map((c) => ref.collection(c).get()));
            return [(await ref.get()).data(), subs.map((s) => s.docs.map((d) => [d.id, d.updateTime.toMillis()]))];
          }),
        ),
      );
    const before = await snapshot();
    const v = (await view(a, b.uid)).body.result!;
    expect(v.decks.map((d) => d.id)).toContain(JINX);
    expect(await snapshot()).toBe(before);
  });
});

describe('FRND-084 the displayed cards in the view (H-1892)', () => {
  const GUST = { cardKey: 'gust', printingId: 'OGN-020' };
  const ARC = { cardKey: 'ion arc', printingId: 'OGN-012' };
  const RAY = { cardKey: 'hextech ray', printingId: 'OGN-030a' };
  const KEN = { cardKey: 'kennen', printingId: 'OGN-100' };
  const pick = (uid: string, data: Record<string, unknown>) =>
    db().collection('users').doc(uid).collection('profile').doc('cards').set({ ...meta, ...data });

  it('FRND-084 (b) / AC 45 the picks in order; a hidden card and one held only by a hidden deck are dropped without a trace', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    await pick(b.uid, { cards: [GUST, ARC, RAY] });
    expect((await view(a, b.uid)).body.result!.profileCards).toEqual([GUST, ARC, RAY]);
    // Hiding Jinx Aggro takes both Hextech Ray copies with it; one Ion Arc is left in Card Inbox.
    await seedB(b.uid, { cards: ['gust'], decks: [JINX] });
    const v = (await view(a, b.uid)).body.result!;
    expect(v.profileCards).toEqual([ARC]);
    expect(v.partial).toBe(false);
    // Hextech Ray itself isn't hidden: B's wishlist still names it, but no longer in the printing that was picked.
    expect(searchable(v, b.uid)).not.toMatch(/gust|OGN-020|OGN-030a/i);
    await seedB(b.uid);
    expect((await view(a, b.uid)).body.result!.profileCards).toEqual([GUST, ARC, RAY]);
  });

  it('AC 45 a document holding a card B does not own, a repeat, a u entry, a broken one and four good ones: the first three that pass', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    await pick(b.uid, {
      cards: [{ cardKey: 'teemo', printingId: 'OGN-099' }, GUST, GUST, { cardKey: 'gust', printingId: 'u' }, 'text', KEN, { ...ARC, note: 'secret' }, RAY],
    });
    const v = (await view(a, b.uid)).body.result!;
    expect(v.profileCards).toEqual([GUST, KEN, ARC]);
    expect(searchable(v, b.uid)).not.toMatch(/teemo|secret/);
  });

  it('FRND-084 (c) / AC 45 schemaVersion 2, or cards that are not a list: no profileCards, the rest is whole and not partial', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    for (const data of [{ schemaVersion: 2, cards: [GUST] }, { cards: 'gust' }, {}]) {
      await pick(b.uid, data);
      const v = (await view(a, b.uid)).body.result!;
      expect(v).not.toHaveProperty('profileCards');
      expect(v.partial).toBe(false);
      expect(v.decks).toHaveLength(2);
    }
  });

  it('FRND-084 (c) the read of the displayed cards fails: the view still comes, without them and not partial', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    await pick(b.uid, { cards: [GUST] });
    const get = DocumentReference.prototype.get;
    let failed = 0;
    const spy = vi.spyOn(DocumentReference.prototype, 'get').mockImplementation(function (this: DocumentReference) {
      if (!this.path.endsWith('/profile/cards')) return get.call(this);
      failed++;
      return Promise.reject(new Error('read failed'));
    });
    try {
      const v = await readFriendView(a.uid, b.uid, db());
      expect(failed).toBe(1);
      expect(v).not.toHaveProperty('profileCards');
      expect(v.partial).toBe(false);
      expect(v.decks).toHaveLength(2);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('FRND-061 / FRND-064 / AC 16 / AC 17 refusals and fail closed', () => {
  it('AC 16 unauthenticated call: unauthenticated', async () => {
    const r = await call<FriendView>('getFriendView', { friendUid: 'someone' });
    expect(r.body.error?.status).toBe('UNAUTHENTICATED');
  });

  it('AC 16 own uid, empty or missing friendUid: invalid-argument', async () => {
    const a = await user('RJ Smith');
    for (const arg of [a.uid, '', undefined, 42]) {
      const r = await view(a, arg);
      expect(r.body.error?.status).toBe('INVALID_ARGUMENT');
      expect(r.body.error?.details).toEqual({ reason: 'invalid-argument' });
    }
  });

  it('FRND-061 (3) a caller with no username: failed-precondition / no-username', async () => {
    const d = await user();
    const b = await user('Zoë');
    const r = await view(d, b.uid);
    expect(r.body.error?.status).toBe('FAILED_PRECONDITION');
    expect(r.body.error?.details).toEqual({ reason: 'no-username' });
  });

  it('AC 16 not friends: permission-denied / not-friends and nothing of C', async () => {
    const a = await user('RJ Smith');
    const c = await user('Kai');
    await seedB(c.uid);
    const r = await view(a, c.uid);
    expect(r.body.error?.status).toBe('PERMISSION_DENIED');
    expect(r.body.error?.details).toEqual({ reason: 'not-friends' });
    expect(r.body.result).toBeUndefined();
    expect(JSON.stringify(r.body)).not.toContain('Ion Arc');
  });

  it('AC 16 / FRND-091 a friend who deleted the account (account document gone, edge left): the same not-friends', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    await db().collection('users').doc(b.uid).delete();
    const r = await view(a, b.uid);
    expect(r.body.error?.details).toEqual({ reason: 'not-friends' });
  });

  it('FRND-023 / AC 8 after Remove friend the view is refused with not-friends', async () => {
    const { a, b } = await pair();
    await seedB(b.uid);
    expect((await call<FriendCallReply>('removeFriend', { friendUid: a.uid }, b.idToken)).status).toBe(200);
    expect((await view(a, b.uid)).body.error?.details).toEqual({ reason: 'not-friends' });
  });

  it('FRND-064 / AC 17 sharing schemaVersion 2: unavailable / sharing-unreadable and nothing returned', async () => {
    const { a, b } = await pair();
    await seedB(b.uid, {}, { sharingSchema: 2 });
    const r = await view(a, b.uid);
    expect(r.body.error?.status).toBe('UNAVAILABLE');
    expect(r.body.error?.details).toEqual({ reason: 'sharing-unreadable' });
    expect(r.body.result).toBeUndefined();
    expect(JSON.stringify(r.body)).not.toContain('Ion Arc');
  });

  it('FRND-064 / AC 17 a deck with schemaVersion 2 is left out and partial is true', async () => {
    const { a, b } = await pair();
    await seedB(b.uid, {}, { badDeck: true });
    const v = (await view(a, b.uid)).body.result!;
    expect(v.partial).toBe(true);
    expect(v.decks.map((d) => d.id)).toEqual([JINX]);
  });

  it('FRND-050 / FRND-064 a hidden deck with schemaVersion 2 and a hidden folder with an unknown icon: left out, partial, and their copies don’t show in the collection', async () => {
    const { a, b } = await pair();
    await seedB(b.uid, { decks: [KENNEN], folders: [BINDER] }, { badDeck: true });
    await db().doc(`users/${b.uid}/state/folders`).update({ [`folders.${BINDER}.icon`]: 'newIcon' });
    const v = (await view(a, b.uid)).body.result!;
    expect(v.partial).toBe(true);
    expect(v.collection).toEqual({ 'ion arc': { 'OGN-012': 3 }, gust: { 'OGN-020': 1 }, 'hextech ray': { 'OGN-030': 1, 'OGN-030a': 1 } });
    expect(searchable(v, b.uid)).not.toMatch(/kennen|Trade binder/i);
  });

  it('FRND-041 a friend with no documents at all: an empty view, not partial', async () => {
    const { a, b } = await pair();
    const v = (await view(a, b.uid)).body.result!;
    expect(v).toMatchObject({ collection: {}, folders: [], decks: [], wishlist: [], partial: false, username: 'Zoë' });
  });
});
