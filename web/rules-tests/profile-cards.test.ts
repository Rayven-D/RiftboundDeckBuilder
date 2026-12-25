/**
 * SPEC-010 SYNC-192 (H-1892): `FirestoreProfileCardsRemote` against the Firestore emulator with the real rules. The limits
 * of the rules themselves are in `firestore.rules.test.ts`. Run: `cd web; npm run test:rules`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RulesTestEnvironment, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Firestore, Timestamp, doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FirestoreProfileCardsRemote } from '../src/app/core/sync/adapters/firebase-adapters';

const GUST = { cardKey: 'gust', printingId: 'OGN-020' };
const KAISA = { cardKey: "kai'sa, survivor", printingId: 'OGN-012a' };
const T = Timestamp.fromMillis(Date.UTC(2026, 11, 25, 12));

let env: RulesTestEnvironment;
const remote = (uid: string) => new FirestoreProfileCardsRemote(env.authenticatedContext(uid).firestore() as unknown as Firestore);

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
    const f = ctx.firestore() as unknown as Firestore;
    await setDoc(doc(f, 'users/uA'), { schemaVersion: 1, createdAt: T, updatedAt: T, syncedAt: T, lastClientVersion: 'test' });
  });
});

describe('SYNC-192 FirestoreProfileCardsRemote', () => {
  it('SYNC-192 (a), (b) / FRND-081 no document reads as null; a write creates it, the next replaces every card, an empty one keeps an empty list', async () => {
    const a = remote('uA');
    expect(await a.read('uA')).toBeNull();
    await a.write('uA', [GUST, KAISA]);
    expect(await a.read('uA')).toMatchObject({ schemaVersion: 1, cards: [GUST, KAISA] });
    await a.write('uA', [KAISA]);
    expect(await a.read('uA')).toMatchObject({ cards: [KAISA] });
    await a.write('uA', []);
    await env.withSecurityRulesDisabled(async (ctx) => {
      const d = (await getDoc(doc(ctx.firestore() as unknown as Firestore, 'users/uA/profile/cards'))).data()!;
      expect(Object.keys(d).sort()).toEqual(['cards', 'schemaVersion', 'syncedAt', 'updatedAt']);
      expect(d['cards']).toEqual([]);
    });
  });

  it('FRND-082 (e) a refused read or write is permission-denied', async () => {
    const b = remote('uB');
    await expect(b.read('uA')).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(b.write('uA', [GUST])).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(remote('uA').write('uA', [GUST, GUST, GUST, GUST])).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
