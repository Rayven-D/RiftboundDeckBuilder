/** SPEC-006 DECK-166 (AC 82), SPEC-010 SYNC-091 / SYNC-141 (d) (H-1829): the kept draft of a new deck. */
import { MemoryBackend } from '../../core/storage/kv-backend';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { KeptDraftStore, clearKeptDrafts, keptDraftKey, parseKeptDraft, serializeKeptDraft, type KeptZones } from './kept-draft';
import { guardKeptDrafts } from './kept-draft-guard';

const NAMES: Record<string, string> = { ahri: 'Ahri', charm: 'Charm', 'ion arc': 'Ion Arc', 'calm rune': 'Calm Rune' };
const nameOf = (k: string) => NAMES[k] ?? null;
const ZONES: KeptZones = {
  legend: { cardKey: 'ahri', name: 'Ahri', qty: 1 },
  champion: null,
  main: [
    { cardKey: 'ion arc', name: 'Ion Arc', qty: 3 },
    { cardKey: 'charm', name: 'Charm', qty: 1 },
  ],
  battlefields: [],
  runes: [{ cardKey: 'calm rune', name: 'Calm Rune', qty: 6 }],
  sideboard: [{ cardKey: 'charm', name: 'Charm', qty: 2 }],
};
const raw = (over: object = {}) => JSON.stringify({ ...JSON.parse(serializeKeptDraft(ZONES, null)), ...over });

describe('the kept draft of a new deck (SPEC-006 DECK-166)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.removeItem(STORAGE_KEYS.syncLog);
  });
  afterEach(() => {
    sessionStorage.clear();
    localStorage.removeItem(STORAGE_KEYS.syncLog);
  });

  it('DECK-166 (a) AC 82 holds only card keys, counts, zones and a typed name, and reads back the same', () => {
    const s = serializeKeptDraft(ZONES, 'Storm');
    expect(JSON.parse(s)).toEqual({
      v: 1,
      name: 'Storm',
      zones: {
        legend: [['ahri', 1]],
        champion: [],
        main: [
          ['ion arc', 3],
          ['charm', 1],
        ],
        battlefields: [],
        runes: [['calm rune', 6]],
        sideboard: [['charm', 2]],
      },
    });
    expect(parseKeptDraft(s, nameOf)).toEqual({ zones: ZONES, name: 'Storm' });
    expect(parseKeptDraft(serializeKeptDraft(ZONES, null), nameOf)).toEqual({ zones: ZONES, name: null });
  });

  it('DECK-166 a broken value is ignored', () => {
    const zones = JSON.parse(raw()).zones;
    for (const bad of [
      null,
      '',
      '{',
      'null',
      '[]',
      '3',
      raw({ v: 2 }),
      raw({ name: 4 }),
      raw({ name: 'x'.repeat(81) }),
      raw({ zones: null }),
      raw({ zones: {} }),
      raw({ zones: { ...zones, main: 'ion arc' } }),
      raw({ zones: { ...zones, main: [['ion arc', 0]] } }),
      raw({ zones: { ...zones, main: [['ion arc', 1.5]] } }),
      raw({ zones: { ...zones, main: [['ion arc', 1000]] } }),
      raw({ zones: { ...zones, main: [['ion arc', '2']] } }),
      raw({ zones: { ...zones, main: [['no such card', 1]] } }),
      raw({ zones: { ...zones, main: [['charm', 1], ['charm', 1]] } }),
      raw({ zones: { ...zones, legend: [['ahri', 2]] } }),
      raw({ zones: { ...zones, legend: [['ahri', 1], ['charm', 1]] } }),
      raw({ zones: { legend: [], champion: [], main: [], battlefields: [], runes: [], sideboard: [] } }),
    ]) {
      expect(parseKeptDraft(bad, nameOf), String(bad)).toBeNull();
    }
    expect(parseKeptDraft(raw(), () => null)).toBeNull();
  });

  it('DECK-166 (a), (f) is kept per signed-in user; with no user, or blocked storage, nothing is kept and nothing throws', () => {
    new KeptDraftStore(sessionStorage, 'u1').save(ZONES, null);
    expect(Object.keys(sessionStorage)).toEqual([keptDraftKey('u1')]);
    expect(new KeptDraftStore(sessionStorage, 'u2').load(nameOf)).toBeNull();
    expect(new KeptDraftStore(sessionStorage, 'u1').load(nameOf)?.zones).toEqual(ZONES);
    new KeptDraftStore(sessionStorage, null).save(ZONES, null);
    expect(sessionStorage.length).toBe(1);
    new KeptDraftStore(sessionStorage, 'u1').clear();
    expect(sessionStorage.length).toBe(0);
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const store = new KeptDraftStore(blocked, 'u1');
    expect(() => store.save(ZONES, null)).not.toThrow();
    expect(store.load(nameOf)).toBeNull();
    expect(() => store.clear()).not.toThrow();
  });

  it('DECK-166 (c) SYNC-091 AC 82 the sign-out device clear removes every kept draft and nothing else of the session storage', async () => {
    new KeptDraftStore(sessionStorage, 'u1').save(ZONES, null);
    new KeptDraftStore(sessionStorage, 'u2').save(ZONES, null);
    sessionStorage.setItem('other', 'x');
    const stores = createBrowserStores(new MemoryBackend(), { now: () => 0, changed: () => undefined, readOnly: () => false });
    await stores.raw.clearAll();
    expect(Object.keys(sessionStorage)).toEqual(['other']);
    expect(() => clearKeptDrafts(null)).not.toThrow();
  });

  it('DECK-166 (c) AC 82 on app load only the signed-in account’s draft stays; another tab signing out or switching account removes it', () => {
    const log = (uid: string | null) => JSON.stringify({ uid });
    localStorage.setItem(STORAGE_KEYS.syncLog, log('u1'));
    for (const u of ['u1', 'u2']) new KeptDraftStore(sessionStorage, u).save(ZONES, null);
    const stop = guardKeptDrafts();
    expect(Object.keys(sessionStorage)).toEqual([keptDraftKey('u1')]);
    // A write to the log by the same account keeps it.
    dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.syncLog, oldValue: log('u1'), newValue: log('u1') }));
    expect(sessionStorage.length).toBe(1);
    dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.syncLog, oldValue: log('u1'), newValue: null }));
    expect(sessionStorage.length).toBe(0);
    new KeptDraftStore(sessionStorage, 'u1').save(ZONES, null);
    dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.syncLog, oldValue: log('u1'), newValue: log('u2') }));
    expect(sessionStorage.length).toBe(0);
    stop();
  });
});
