// SPEC-021 PRICE-011, PRICE-013, PRICE-100, PRICE-110 (H-1512): the sync's real Firestore side (`liveDeps`) on the
// emulator (`npm run test:functions`), with the HTTP side replaced by the hand-made fixtures (no network).
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { liveDeps, runPriceSync } from '../src/price-sync';
import { adminDb, clearEmulators } from './emulator';
import { BUILD_1, BUILD_2, fixtureGroups, fixturePrintings, fixtureRoutes, recorder } from './price-fixtures';

const ON_EMULATOR = !!process.env['FIRESTORE_EMULATOR_HOST'];

const SEED = {
  schemaVersion: 1,
  enabled: false,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31.000Z',
  syncedAt: '2026-12-14T21:00:05.000Z',
  p: { 'OGN-999/298': { id: 999999, n: 9.99 } },
  stats: { linked: 1, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 34 },
};

/** liveDeps' Firestore and logging, with the fixture HTTP, clock and printings. */
function deps(lastUpdated: string, fail?: string) {
  const routes = fixtureRoutes(fixtureGroups(), lastUpdated);
  if (fail) routes.set(fail, { status: 500, body: 'Internal Server Error' });
  const fake = recorder(routes, null).deps;
  return { ...liveDeps(), get: fake.get, sleep: fake.sleep, now: fake.now, printings: fixturePrintings };
}

describe.skipIf(!ON_EMULATOR)('SPEC-021 sync against the Firestore emulator (H-1512)', () => {
  const ref = () => adminDb().doc('prices/tcgplayer');
  beforeEach(async () => {
    await clearEmulators();
    await ref().set(SEED);
  });
  afterAll(async () => clearEmulators());

  it('PRICE-013 AC 2: a failed third-group prices request leaves the stored document byte-for-byte unchanged', async () => {
    const before = await ref().get();
    const result = await runPriceSync(deps(BUILD_2, 'https://tcgcsv.com/tcgplayer/89/1003/prices'));
    expect(result.status).toBe('failed');
    const after = await ref().get();
    expect(after.data()).toEqual(before.data());
    expect(after.updateTime?.isEqual(before.updateTime!)).toBe(true);
  });

  it('PRICE-011 AC 1: the same build time as stored writes nothing', async () => {
    const before = await ref().get();
    expect((await runPriceSync(deps(BUILD_1))).status).toBe('skipped');
    expect((await ref().get()).updateTime?.isEqual(before.updateTime!)).toBe(true);
  });

  it('PRICE-013 PRICE-100 PRICE-110: a newer build replaces the whole document once, keeping enabled', async () => {
    expect((await runPriceSync(deps(BUILD_2))).status).toBe('written');
    const data = (await ref().get()).data()!;
    expect(data['enabled']).toBe(false);
    expect(data['buildAt']).toBe('2026-12-21T20:05:10.000Z');
    expect(data['p']['OGN-999/298']).toBeUndefined();
    expect(data['p']['OGN-099a/298']).toEqual({ id: 652799, f: 2.35 });
    expect(data['stats']).toMatchObject({ linked: 5, nameMismatch: ['OGN-271/298'], noMatch: ['UNL-T01', 'UNL-T02'], unlinkedProducts: 2, requests: 8 });
  });
});
