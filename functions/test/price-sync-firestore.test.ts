// SPEC-021 PRICE-011, PRICE-013, PRICE-100, PRICE-110 (H-1512), PRICE-140 to PRICE-142 (H-1763): the sync's real Firestore side (`liveDeps`) on the
// emulator (`npm run test:functions`), with the HTTP side replaced by the hand-made fixtures (no network).
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { liveDeps, runPriceSync } from '../src/price-sync';
import { adminDb, clearEmulators } from './emulator';
import { BUILD_1, BUILD_2, emptyStandIns, fixtureGroups, fixtureRoutes, recorder } from './price-fixtures';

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
  return { ...liveDeps(), get: fake.get, sleep: fake.sleep, now: fake.now, snapshot: fake.snapshot };
}

describe.skipIf(!ON_EMULATOR)('SPEC-021 sync against the Firestore emulator (H-1512)', () => {
  const ref = () => adminDb().doc('prices/tcgplayer');
  const listRef = () => adminDb().doc('prices/standins');
  const LIST_SEED = {
    ...emptyStandIns(SEED.buildAt),
    s: { 'SFD-R01': { set: 'SFD', number: 'R01', name: 'Fury Rune', cardKey: 'fury rune', id: 900701, n: 0.1 } },
  };
  beforeEach(async () => {
    await clearEmulators();
    await ref().set(SEED);
    await listRef().set(LIST_SEED);
  });
  afterAll(async () => clearEmulators());

  it('PRICE-013 AC 2: a failed third-group prices request leaves the stored document byte-for-byte unchanged', async () => {
    const before = await ref().get();
    const listBefore = await listRef().get();
    const result = await runPriceSync(deps(BUILD_2, 'https://tcgcsv.com/tcgplayer/89/1003/prices'));
    expect(result.status).toBe('failed');
    const after = await ref().get();
    expect(after.data()).toEqual(before.data());
    expect(after.updateTime?.isEqual(before.updateTime!)).toBe(true);
    expect((await listRef().get()).updateTime?.isEqual(listBefore.updateTime!)).toBe(true);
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

  it('PRICE-140 PRICE-013: the stand-in list is replaced whole in the same commit as the price document', async () => {
    expect((await runPriceSync(deps(BUILD_2))).status).toBe('written');
    const [price, list] = [await ref().get(), await listRef().get()];
    // The fixture has no product for SFD-R01, so the stored entry is gone and its price is dropped (CARD-090).
    expect(list.data()).toEqual({
      ...emptyStandIns(price.get('buildAt')),
      syncedAt: price.get('syncedAt'),
      s: { 'SFD-R01': { set: 'SFD', number: 'R01', name: 'Fury Rune', cardKey: 'fury rune', id: 900701, gone: true } },
    });
    expect(list.updateTime?.isEqual(price.updateTime!)).toBe(true);
  });

  it('PRICE-011 AC 39: a current price document and no stand-in list: both are written, the list switched on', async () => {
    await listRef().delete();
    expect((await runPriceSync(deps(BUILD_1))).status).toBe('written');
    expect((await listRef().get()).data()).toMatchObject({ schemaVersion: 1, enabled: true, buildAt: SEED.buildAt, s: {}, was: {}, promo: [] });
  });

  it('PRICE-013 AC 39: when the atomic write fails, neither document changes', async () => {
    const [before, listBefore] = [await ref().get(), await listRef().get()];
    const d = deps(BUILD_2);
    // Firestore refuses `undefined`, here in the second document only; the price document must not go through alone.
    const broken = { ...d, write: (p: Parameters<typeof d.write>[0], l: Parameters<typeof d.write>[1]) => d.write(p, { ...l!, was: { x: undefined as unknown as string } }) };
    await expect(runPriceSync(broken)).rejects.toThrow();
    expect((await ref().get()).updateTime?.isEqual(before.updateTime!)).toBe(true);
    expect((await listRef().get()).updateTime?.isEqual(listBefore.updateTime!)).toBe(true);
  });

  it('PRICE-013 AC 39: an unusable stored list (schemaVersion 2) stays untouched and the price document is still written', async () => {
    await listRef().set({ ...LIST_SEED, schemaVersion: 2 });
    const listBefore = await listRef().get();
    expect(await runPriceSync(deps(BUILD_2))).toMatchObject({ status: 'written', standInsSkipped: 'unusable: schemaVersion 2' });
    expect((await ref().get()).get('buildAt')).toBe('2026-12-21T20:05:10.000Z');
    const list = await listRef().get();
    expect(list.data()).toEqual(listBefore.data());
    expect(list.updateTime?.isEqual(listBefore.updateTime!)).toBe(true);
  });

  /** A newer build is synced, and `change` is made by hand in `target` after the run has read the documents and before it writes. */
  async function switchedDuringRun(change: Record<string, unknown>, target = listRef()) {
    const d = deps(BUILD_2);
    let changed = 0;
    const get: typeof d.get = async (url, headers) => {
      if (url.endsWith('/groups')) {
        await target.update(change);
        changed++;
      }
      return d.get(url, headers);
    };
    expect((await runPriceSync({ ...d, get })).status).toBe('written');
    expect(changed).toBe(1);
    const doc = await target.get();
    expect(doc.get('buildAt')).toBe('2026-12-21T20:05:10.000Z');
    return doc.get('enabled');
  }

  it('PRICE-100 (H-1766): a price switch changed during the run is kept, both ways, and the stand-in switch stays its own', async () => {
    await ref().set({ ...SEED, enabled: true });
    expect(await switchedDuringRun({ enabled: false }, ref())).toBe(false);
    expect((await listRef().get()).get('enabled')).toBe(true);
    await ref().set(SEED);
    expect(await switchedDuringRun({ enabled: true }, ref())).toBe(true);
  });

  it('PRICE-100 (H-1766): the first run creates the price document switched on', async () => {
    await ref().delete();
    expect((await runPriceSync(deps(BUILD_2))).status).toBe('written');
    expect((await ref().get()).get('enabled')).toBe(true);
  });

  it('PRICE-142 AC 39: a stand-in switch changed during the run is kept, both ways', async () => {
    expect(await switchedDuringRun({ enabled: false })).toBe(false);
    await ref().set(SEED);
    await listRef().set({ ...LIST_SEED, enabled: false });
    expect(await switchedDuringRun({ enabled: true })).toBe(true);
  });

  it('PRICE-142 AC 39: a list with no enabled field gets true, unless the field is set to false during the run', async () => {
    const noField: Record<string, unknown> = { ...LIST_SEED };
    delete noField['enabled'];
    await listRef().set(noField);
    expect((await runPriceSync(deps(BUILD_2))).status).toBe('written');
    expect((await listRef().get()).get('enabled')).toBe(true);
    await ref().set(SEED);
    await listRef().set(noField);
    expect(await switchedDuringRun({ enabled: false })).toBe(false);
  });
});
