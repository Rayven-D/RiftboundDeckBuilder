import { planPush, MAP_CAPS } from './push-plan';
import { emptySyncLog } from './sync-log';
import { stampFolders, stampLocks } from './stamp';
import { documentSize } from './testing/firestore-size';
import type { DeckLock, StoredFolders, UserDeck } from '../storage/records';

/**
 * SPEC-010 SYNC-017 / SYNC-020 / SYNC-112 / SYNC-123 (v0.22, H-721): measured sizes of `users/{uid}/state/locks`
 * (one entry per locked deck, `d|<deckId>` → { lockedAt, updatedAt }, both timestamps) and `users/{uid}/state/folders`
 * (placements `<folderId>|<cardKey>` → { c, t }), as the push writes them, by the storage-size rules in
 * [[Firestore Data Shape]].
 *
 * Card names: 60 invented names with the length spread of real Riftbound names (11 to 28 characters, e.g. "Hextech
 * Ray", "Kennen, Heart of the Tempest"); the cardKey is the lower-cased name, with a number to make more of them.
 */
const NAMES = [
  'Hextech Ray', 'Gust', 'Lightning Rush', 'Kennen, Heart of the Tempest', 'Kennen, Storm of Shuriken', 'Zaun Warrens',
  "Kai'Sa, Survivor", 'Chaos Rune', 'Order Rune', 'Calm Rune', 'Fury Rune', 'Mind Rune', 'Body Rune', 'Ember Spark',
  'Iron Warden', 'Mist Walker', 'Rally Banner', 'Void Gate', 'Storm Caller', 'Ash Hound', 'Ember Queen',
  'Thundering Ascent', 'Shadow of the Peaks', 'Recall Point', 'Piltover Enforcer', 'Noxian Guillotine', 'Ironclad Vanguard',
  'Shuriken Volley', 'Mark of the Storm', 'Electrical Surge', 'Blade of the Ruined', 'Duskwood Stalker', 'Sun Disc Relic',
  'Arcane Comet', 'Grasp of Shadows', 'Tidecaller Pearl', 'Falling Star', 'Riverbank Scout', 'Undercity Smuggler',
  'Watcher of the Gate', 'Frostfire Lantern', 'Bilgewater Hook', 'Shurima Sandstorm', 'Ionian Blossom', 'Freljord Howl',
  'Targon Pilgrim', 'Demacian Standard', 'Ixtal Canopy', 'Void Seeker', 'Hexgate Courier', 'Chemtech Brute',
  'Shimmer Runner', 'Crimson Duelist', 'Starforged Blade', 'Ruined Kingdom', 'Glacial Prison', 'Spirit Fox',
  'Wandering Merchant', 'Clockwork Sentry', 'Echoing Battlefield',
];
const uuid = (n: number) => `0b7c0000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const UID = 'Q3x9LmP0aZ7tR2vK8sN4bW6yJ1cD'; // a 28-character Firebase uid
const T = Date.UTC(2026, 10, 30, 12);
const iso = new Date(T).toISOString();

function measureLocks(decks: number): { entries: number; bytes: number } {
  const locks: DeckLock[] = [];
  const deckList: UserDeck[] = [];
  for (let d = 0; d < decks; d++) {
    deckList.push({ id: uuid(d) } as UserDeck);
    locks.push({ deckId: uuid(d), lockedAt: new Date(T + d * 1000).toISOString() });
  }
  let log = stampLocks(emptySyncLog(), { schemaVersion: 3, updatedAt: iso, locks }, T);
  log = { ...log, cloudDocs: deckList.map((d) => `deck:${d.id}`) };
  const plan = planPush(
    { collection: null, tags: null, locks: { schemaVersion: 3, updatedAt: '', locks }, decks: deckList, unreadableDecks: [] },
    log,
    { now: T, readOnly: [] },
  );
  const sent = plan.changes.locks!;
  const doc = { schemaVersion: 1, updatedAt: sent.updatedAt, syncedAt: T, locks: sent.locks };
  return { entries: Object.keys(sent.locks).length, bytes: documentSize(`users/${UID}/state/locks`, doc) };
}

/** `folders` folders; `cards` cards each placed in `perCard` folders with `keys` copy keys (printings) each. */
function foldersRecord(folders: number, cards: number, perCard: number, keys: number): StoredFolders {
  const rec: StoredFolders = { schemaVersion: 1, updatedAt: iso, folders: [], placements: {}, copiesMigratedAt: iso };
  const fid = (n: number) => `f_${String(n).padStart(6, '0')}`;
  for (let f = 0; f < folders; f++) {
    rec.folders.push({ id: fid(f), name: `Binder ${f + 1}`, icon: 'binder', useForDecks: true, createdAt: iso, updatedAt: iso });
  }
  for (let c = 0; c < cards; c++) {
    const cardKey = `${NAMES[c % NAMES.length].toLowerCase()} ${c}`;
    for (let i = 0; i < perCard; i++) {
      const counts: Record<string, number> = {};
      for (let k = 0; k < keys; k++) counts[`OGN-${String((c * 7 + k) % 999).padStart(3, '0')}${k ? 'a' : ''}`] = 1 + k;
      ((rec.placements[fid((c + i) % folders)] ??= {}) as Record<string, Record<string, number>>)[cardKey] = counts;
    }
  }
  return rec;
}

function measureFolders(rec: StoredFolders): { placements: number; bytes: number; tooLarge: string[] } {
  const log = stampFolders(emptySyncLog(), rec, T);
  const plan = planPush({ collection: null, tags: null, locks: null, folders: rec, decks: [], unreadableDecks: [] }, log, {
    now: T,
    readOnly: [],
  });
  const sent = plan.changes.folders;
  if (!sent) return { placements: 0, bytes: 0, tooLarge: plan.tooLarge };
  const doc = {
    schemaVersion: 1,
    updatedAt: sent.updatedAt,
    syncedAt: T,
    copiesMigratedAt: sent.copiesMigratedAt ?? null,
    folders: sent.folders,
    placements: sent.placements,
  };
  return { placements: Object.keys(sent.placements).length, bytes: documentSize(`users/${UID}/state/folders`, doc), tooLarge: plan.tooLarge };
}

describe('SYNC-017 / SYNC-112 / SYNC-123 state/locks size with per-deck locks (v0.22, H-721)', () => {
  it('SYNC-017 v0.22 100 locked decks are 100 `d|<deckId>` entries of about 110 B each', () => {
    const r = measureLocks(100);
    console.log(`H-721 measured: state/locks 100 locked decks = ${r.entries} entries, ${r.bytes} bytes`);
    expect(r.entries).toBe(100);
    expect(r.bytes).toBeLessThan(15_000);
    expect(MAP_CAPS.locks).toBe(6000); // the rules cap stays 6000 while old keys may exist (SYNC-017)
  });
});

describe('SYNC-020 / SYNC-112 / SYNC-123 state/folders size (v0.22, H-721; Open question 21)', () => {
  it('SYNC-020 a heavy user (1,200 cards in 2 folders each, about 3,000 printings) fits under the 700 KB SYNC-123 level', () => {
    const r = measureFolders(foldersRecord(10, 1200, 2, 1));
    const withPrintings = measureFolders(foldersRecord(10, 1200, 2, 2));
    console.log(`H-721 measured: state/folders 2,400 placements x 1 key = ${r.bytes} bytes; x 2 keys = ${withPrintings.bytes} bytes`);
    expect(r.placements).toBe(2400);
    expect(withPrintings.bytes).toBeLessThan(700 * 1024);
  });

  it('SYNC-020 the 6,000-placement cap with 2 copy keys each stays under 1 MiB', () => {
    const r = measureFolders(foldersRecord(100, 3000, 2, 2));
    console.log(`H-721 measured: state/folders 6,000 placements x 2 keys, 100 folders = ${r.bytes} bytes`);
    expect(r.placements).toBe(MAP_CAPS.placements);
    expect(r.bytes).toBeLessThan(1_048_576);
  });
});
