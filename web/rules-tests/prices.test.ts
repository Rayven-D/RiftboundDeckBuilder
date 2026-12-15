/**
 * SPEC-021 PRICE-111 (H-1512), AC 8: `prices/tcgplayer` is public to read and no client can write it; only the
 * `syncTcgPrices` function (Admin SDK) does. Run with `npm run test:rules` (Firestore emulator, Java 21).
 * The document below is invented test data.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RulesTestEnvironment, assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Firestore, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const PRICE_DOC = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31.000Z',
  syncedAt: '2026-12-14T21:00:05.000Z',
  p: { 'OGN-012/298': { id: 900012, n: 0.4, f: 1.1 } },
  stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 8 },
};

let env: RulesTestEnvironment;
const db = (uid: string): Firestore => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const anon = (): Firestore => env.unauthenticatedContext().firestore() as unknown as Firestore;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rift-builder',
    firestore: { rules: readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8') },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const admin = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(admin, 'prices/tcgplayer'), PRICE_DOC);
    await setDoc(doc(admin, 'prices/other'), PRICE_DOC);
  });
});

describe('PRICE-111 prices/tcgplayer rules (SPEC-021 AC 8, H-1512)', () => {
  it('PRICE-111 AC 8: a signed-out get of prices/tcgplayer succeeds', async () => {
    const snap = await assertSucceeds(getDoc(doc(anon(), 'prices/tcgplayer')));
    expect(snap.data()?.['p']).toEqual(PRICE_DOC.p);
  });

  it('PRICE-111: a signed-in get succeeds', async () => {
    await assertSucceeds(getDoc(doc(db('uA'), 'prices/tcgplayer')));
  });

  it('PRICE-111 AC 8: a signed-in client set, update or delete of prices/tcgplayer is denied', async () => {
    const ref = doc(db('uA'), 'prices/tcgplayer');
    await assertFails(setDoc(ref, { ...PRICE_DOC, enabled: false }));
    await assertFails(updateDoc(ref, { enabled: false }));
    await assertFails(deleteDoc(ref));
  });

  it('PRICE-111: a signed-out client set, update or delete is denied, and a create on an empty path too', async () => {
    const ref = doc(anon(), 'prices/tcgplayer');
    await assertFails(setDoc(ref, PRICE_DOC));
    await assertFails(updateDoc(ref, { enabled: false }));
    await assertFails(deleteDoc(ref));
    await env.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(ctx.firestore() as unknown as Firestore, 'prices/tcgplayer')));
    await assertFails(setDoc(doc(db('uA'), 'prices/tcgplayer'), PRICE_DOC));
  });

  it('PRICE-111: no list of prices/ and no other document under it', async () => {
    await assertFails(getDocs(collection(anon(), 'prices')));
    await assertFails(getDocs(collection(db('uA'), 'prices')));
    await assertFails(getDoc(doc(anon(), 'prices/other')));
    await assertFails(getDoc(doc(db('uA'), 'prices/other')));
  });
});
