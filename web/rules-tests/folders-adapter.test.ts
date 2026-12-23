/**
 * SPEC-010 v0.22 (H-721): `FirestoreRemoteStore` writes and reads `state/folders` (SYNC-020), deck `copies` /
 * `copiesUpdatedAt` (SYNC-018 (a)) and per-deck locks with the removal of old keys (SYNC-017), against the Firestore
 * emulator with the real rules (`npm run test:rules`). The rules allow exactly what the adapter sends.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RulesTestEnvironment, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Firestore, Timestamp, doc, getDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FirestoreRemoteStore } from '../src/app/core/sync/adapters/firebase-adapters';
import type { DeckDocLive, PushChanges } from '../src/app/shared/sync/sync-types';

const DECK = '0b7c0000-0000-4000-8000-000000000001';
const T = Date.UTC(2026, 10, 30, 12);

let env: RulesTestEnvironment;
const db = (uid: string): Firestore => env.authenticatedContext(uid).firestore() as unknown as Firestore;

async function raw(path: string): Promise<Record<string, unknown> | undefined> {
  let data: Record<string, unknown> | undefined;
  await env.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore() as unknown as Firestore, path))).data();
  });
  return data;
}

const deck = (): DeckDocLive => ({
  schemaVersion: 1,
  updatedAt: T,
  syncedAt: 0,
  createdAt: T - 1000,
  deletedAt: null,
  name: 'Kennen Tempo',
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'manual',
  notes: '',
  catalogVersion: 'cv',
  legend: null,
  champion: null,
  main: [{ cardKey: 'ion arc', name: 'Ion Arc', qty: 3 }],
  sideboard: [],
  runes: [],
  battlefields: [],
  copies: { 'ion arc': { 'OGN-012': 2, u: 1 } },
  copiesUpdatedAt: T + 500,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rift-builder',
    firestore: { rules: readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8') },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => env.clearFirestore());

describe('SYNC-020 / SYNC-018 / SYNC-017 v0.22 FirestoreRemoteStore against the emulator (H-721)', () => {
  it('SPEC-010 AC 96 / AC 97 the migration pass: deck copies, state/folders with copiesMigratedAt and the v3 lock that removes the v0.18 keys are written and read back', async () => {
    const remote = new FirestoreRemoteStore(db('uA'));
    const first: PushChanges = {
      account: { create: true, createdAt: T, updatedAt: T, lastClientVersion: 'test' },
      locks: {
        replace: true,
        updatedAt: T,
        locks: { [`${DECK}|ion arc`]: { lockedAt: T, updatedAt: T }, [`${DECK}|gust`]: { lockedAt: T, updatedAt: T } },
        purge: [],
      },
    };
    expect(await remote.push('uA', first)).toEqual({ account: 'ok', locks: 'ok' });

    const migration: PushChanges = {
      decks: { [DECK]: deck() },
      locks: { replace: false, updatedAt: T + 600, locks: { [`d|${DECK}`]: { lockedAt: T, updatedAt: T + 600 } }, purge: [`${DECK}|ion arc`, `${DECK}|gust`] },
      folders: {
        replace: true,
        updatedAt: T + 600,
        folders: { f_Bnd001: { name: 'Binder', icon: 'binder', useForDecks: true, createdAt: T, updatedAt: T + 600 } },
        placements: { "f_Bnd001|kai'sa, survivor": { c: { 'OGN-020': 1 }, t: T + 600 } },
        purgeFolders: [],
        purgePlacements: [],
        copiesMigratedAt: T + 600,
      },
    };
    expect(await remote.push('uA', migration)).toEqual({ [`deck:${DECK}`]: 'ok', locks: 'ok', folders: 'ok' });

    expect(Object.keys((await raw('users/uA/state/locks'))!['locks'] as object)).toEqual([`d|${DECK}`]);
    const folders = (await raw('users/uA/state/folders'))!;
    expect(folders['copiesMigratedAt']).toBeInstanceOf(Timestamp);
    expect((await raw(`users/uA/decks/${DECK}`))!['copiesUpdatedAt']).toBeInstanceOf(Timestamp);

    const pulled = await remote.pull('uA', null);
    expect(pulled.folders).toEqual({
      schemaVersion: 1,
      updatedAt: T + 600,
      syncedAt: expect.any(Number),
      folders: { f_Bnd001: { name: 'Binder', icon: 'binder', useForDecks: true, createdAt: T, updatedAt: T + 600 } },
      placements: { "f_Bnd001|kai'sa, survivor": { c: { 'OGN-020': 1 }, t: T + 600 } },
      copiesMigratedAt: T + 600,
    });
    expect(pulled.locks!.locks).toEqual({ [`d|${DECK}`]: { lockedAt: T, updatedAt: T + 600 } });
    const d = pulled.decks[DECK] as DeckDocLive;
    expect(d.copies).toEqual({ 'ion arc': { 'OGN-012': 2, u: 1 } });
    expect(d.copiesUpdatedAt).toBe(T + 500);

    // A folder delete: one update() tombstoning the folder and its placement; copiesMigratedAt is left as it is.
    const del: PushChanges = {
      folders: {
        replace: false,
        updatedAt: T + 700,
        folders: { f_Bnd001: { deleted: true, updatedAt: T + 700 } },
        placements: { "f_Bnd001|kai'sa, survivor": { c: {}, t: T + 700 } },
        purgeFolders: [],
        purgePlacements: [],
      },
    };
    expect(await remote.push('uA', del)).toEqual({ folders: 'ok' });
    const after = await remote.pull('uA', null);
    expect(after.folders!.folders).toEqual({ f_Bnd001: { deleted: true, updatedAt: T + 700 } });
    expect(after.folders!.copiesMigratedAt).toBe(T + 600);
  });

  it('SPEC-010 AC 130 / SYNC-020 / SYNC-018 (h) v0.40 (H-1521) a placement with m and a deck with copyMarks are written and read back', async () => {
    const remote = new FirestoreRemoteStore(db('uA'));
    await remote.push('uA', { account: { create: true, createdAt: T, updatedAt: T, lastClientVersion: 'test' } });
    const marked: DeckDocLive = {
      ...deck(),
      main: [{ cardKey: 'ion arc', name: 'Ion Arc', qty: 2 }],
      copies: { 'ion arc': { 'OGN-012/298': 2 } },
      copyMarks: { 'ion arc': { 'OGN-012/298': { f: 1 } } },
    };
    const push: PushChanges = {
      decks: { [DECK]: marked },
      folders: {
        replace: true,
        updatedAt: T + 600,
        folders: { f_ab12cd: { name: 'Binder', icon: 'binder', useForDecks: true, createdAt: T, updatedAt: T + 600 } },
        placements: { 'f_ab12cd|ion arc': { c: { 'OGN-012/298': 1 }, t: T + 600, m: { 'OGN-012/298': { f: 1 } } } },
        purgeFolders: [],
        purgePlacements: [],
        copiesMigratedAt: T + 600,
      },
    };
    expect(await remote.push('uA', push)).toEqual({ [`deck:${DECK}`]: 'ok', folders: 'ok' });
    const pulled = await remote.pull('uA', null);
    expect(pulled.folders!.placements).toEqual({ 'f_ab12cd|ion arc': { c: { 'OGN-012/298': 1 }, t: T + 600, m: { 'OGN-012/298': { f: 1 } } } });
    const d = pulled.decks[DECK] as DeckDocLive;
    expect(d.copies).toEqual({ 'ion arc': { 'OGN-012/298': 2 } });
    expect(d.copyMarks).toEqual({ 'ion arc': { 'OGN-012/298': { f: 1 } } });
  });

  it('SPEC-003 0.38 IMP-083 (m3), (m4) (H-1641) the in-app foil change: updates of a collection card (m raised, new t), a placement (m, new t) and a deck (copyMarks, new copiesUpdatedAt) are accepted and read back', async () => {
    const remote = new FirestoreRemoteStore(db('uA'));
    await remote.push('uA', { account: { create: true, createdAt: T, updatedAt: T, lastClientVersion: 'test' } });
    const P = 'OGN-012/298';
    const base: PushChanges = {
      collection: { replace: true, updatedAt: T, cards: { 'ion arc': { q: 4, t: T, p: { [P]: 4 } } }, purge: [], catalogVersion: 'cv' },
      decks: { [DECK]: { ...deck(), main: [{ cardKey: 'ion arc', name: 'Ion Arc', qty: 1 }], copies: { 'ion arc': { [P]: 1 } } } },
      folders: {
        replace: true,
        updatedAt: T,
        folders: { f_ab12cd: { name: 'Binder', icon: 'binder', useForDecks: true, createdAt: T, updatedAt: T } },
        placements: { 'f_ab12cd|ion arc': { c: { [P]: 2 }, t: T } },
        purgeFolders: [],
        purgePlacements: [],
        copiesMigratedAt: T,
      },
    };
    expect(await remote.push('uA', base)).toEqual({ collection: 'ok', [`deck:${DECK}`]: 'ok', folders: 'ok' });
    // Foil copies set to 4 in Master: Card Inbox's 1, Binder's 2, then the deck's 1 (IMP-083 (m2)), each with new times.
    const t2 = T + 60_000;
    const foil: PushChanges = {
      collection: { replace: false, updatedAt: t2, cards: { 'ion arc': { q: 4, t: t2, p: { [P]: 4 }, m: { [P]: { f: 4 } } } }, purge: [], catalogVersion: 'cv' },
      decks: { [DECK]: { ...(base.decks![DECK] as DeckDocLive), copiesUpdatedAt: t2, copyMarks: { 'ion arc': { [P]: { f: 1 } } } } },
      folders: { replace: false, updatedAt: t2, folders: {}, placements: { 'f_ab12cd|ion arc': { c: { [P]: 2 }, t: t2, m: { [P]: { f: 2 } } } }, purgeFolders: [], purgePlacements: [] },
    };
    expect(await remote.push('uA', foil)).toEqual({ collection: 'ok', [`deck:${DECK}`]: 'ok', folders: 'ok' });
    const pulled = await remote.pull('uA', null);
    expect(pulled.collection!.cards['ion arc']).toEqual({ q: 4, t: t2, p: { [P]: 4 }, m: { [P]: { f: 4 } } });
    expect(pulled.folders!.placements['f_ab12cd|ion arc']).toEqual({ c: { [P]: 2 }, t: t2, m: { [P]: { f: 2 } } });
    const d = pulled.decks[DECK] as DeckDocLive;
    expect([d.copiesUpdatedAt, d.copyMarks, d.updatedAt]).toEqual([t2, { 'ion arc': { [P]: { f: 1 } } }, T]);
  });

  it('SYNC-110 another user cannot read or write state/folders', async () => {
    const owner = new FirestoreRemoteStore(db('uA'));
    await owner.push('uA', { account: { create: true, createdAt: T, updatedAt: T, lastClientVersion: 'test' } });
    const other = new FirestoreRemoteStore(db('uB'));
    const out = await other.push('uA', {
      folders: { replace: true, updatedAt: T, folders: {}, placements: {}, purgeFolders: [], purgePlacements: [] },
    });
    expect(out).toEqual({ folders: 'permission-denied' });
    await expect(other.pull('uA', null)).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
