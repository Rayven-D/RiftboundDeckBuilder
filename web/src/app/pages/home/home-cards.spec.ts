import banlistJson from '../../../../../data/banlist.json';
import cardsJson from '../../../../../data/cards.json';
import formatsJson from '../../../../../data/formats.json';
import { catalogFromSnapshot, type CardSnapshotFile } from '../../core/cards/card-snapshot';
import { displayName } from '../../core/cards/display-names';
import { nameKey } from '../../core/cards/name-key';
import { computePlaces } from '../../core/copies';
import { banStatus } from '../../core/decks/ban-status';
import { computeDeckStats } from '../../core/decks/deck-stats';
import { tileOwnership } from '../../core/decks/tile-ownership';
import type { PlayableCard } from '../../core/decks/types';
import { evaluateLegality, legalityCatalog, toDeckInput } from '../../core/legality';
import { resolverFor } from '../../core/legality/evaluate';
import type { BanListFile, FormatsFile } from '../../core/legality/types';
import { addMissing, computeWishlistView, emptyWishlist } from '../../core/wishlist/wishlist';
import { hasNonFoilVersion } from '../../shared/collection/foil-option';
import { railRows } from '../../shared/collection/places-view';
import { variantChipKey } from '../../shared/deck/variant-chip';
import type { CopyCounts, DeckCard, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import {
  EXAMPLE_COUNTS,
  EXAMPLE_DECK_LIST,
  EXAMPLE_DECK_STATS,
  FALLING_STAR,
  HERO_PICTURES,
  HEXTECH_RAY,
  KAISA,
  KENNEN,
  LEGEND_PICTURES,
  PICTURE_BASE,
  RIVEN,
  WATCHER,
} from './home-cards';

const BANS = banlistJson as BanListFile;
const FORMATS = formatsJson as FormatsFile;
const CATALOG = catalogFromSnapshot(cardsJson as unknown as CardSnapshotFile)!;
const BY_NAME = new Map(Object.values(CATALOG.cards).map((c) => [displayName(c), c]));
const SIX = [HEXTECH_RAY, FALLING_STAR, WATCHER, RIVEN, KENNEN, KAISA];
const NOW = '2026-12-25T12:00:00.000Z';
const DECK_ID = '00000000-0000-4000-8000-000000000001';

/** Both ends of what the ban list knows: the day it was last checked, and once every announced wave is in force. */
const CHECKED = BANS.lastVerified;
const LAST_WAVE = BANS.lists.flatMap((l) => l.waves.map((w) => w.effective)).reduce((a, b) => (a > b ? a : b), CHECKED);

function cardOf(name: string): PlayableCard {
  const c = BY_NAME.get(name);
  if (!c) throw new Error(`no card named ${name}`);
  return c;
}
const zone = (list: readonly (readonly [number, string])[]): DeckCard[] => list.map(([qty, name]) => ({ cardKey: cardOf(name).cardKey, name, qty }));
const L = EXAMPLE_DECK_LIST;
const NO_COPIES = {
  schemaVersion: 1,
  id: DECK_ID,
  name: 'Example',
  format: 'standard',
  source: { kind: 'user', text: null },
  sourceFormat: 'text',
  notes: '',
  createdAt: NOW,
  updatedAt: NOW,
  catalogVersion: CATALOG.catalogVersion,
  legend: zone([[1, L.legend]])[0],
  champion: zone([[1, L.champion]])[0],
  main: zone(L.main),
  sideboard: zone(L.sideboard),
  runes: zone(L.runes),
  battlefields: zone(L.battlefields),
} as unknown as UserDeck;

const legality = (asOf: string, bans: BanListFile = BANS) =>
  evaluateLegality({ deck: toDeckInput(NO_COPIES), format: 'standard', asOf }, legalityCatalog(CATALOG), bans, FORMATS);

const resolve = resolverFor(legalityCatalog(CATALOG));
/** Ban entries are matched as the app matches them, so a Legend listed by its full name is found too. */
const standing = (cardKey: string, bans: BanListFile = BANS) => banStatus(bans, cardKey, 'standard', 'global', CHECKED, (name) => resolve(name) ?? nameKey(name));

/** The example collection: the deck without the missing copies, plus other cards in Card Inbox and two folders. */
function example() {
  const need = new Map<string, number>();
  for (const c of [NO_COPIES.legend!, NO_COPIES.champion!, ...NO_COPIES.main, ...NO_COPIES.sideboard, ...NO_COPIES.runes, ...NO_COPIES.battlefields]) {
    need.set(c.cardKey, (need.get(c.cardKey) ?? 0) + c.qty);
  }
  const held = new Map(need);
  held.set(FALLING_STAR.cardKey, held.get(FALLING_STAR.cardKey)! - 3);
  held.set(WATCHER.cardKey, held.get(WATCHER.cardKey)! - 2);

  const cards: StoredCollection['cards'] = {};
  const own = (key: string, n: number): CopyCounts => {
    const id = CATALOG.cards[key].defaultPrintingId;
    cards[key] = { quantity: n, byPrinting: { [id]: n } };
    return { [key]: { [id]: n } };
  };
  const copies: CopyCounts = {};
  for (const [key, n] of held) if (n > 0) Object.assign(copies, own(key, n));
  const foil = { [HEXTECH_RAY.cardKey]: { [HEXTECH_RAY.printingId]: { f: 3 } } };
  cards[HEXTECH_RAY.cardKey] = { ...cards[HEXTECH_RAY.cardKey], marks: foil[HEXTECH_RAY.cardKey] };
  const deck: UserDeck = { ...NO_COPIES, copies, copyMarks: foil };

  const others = Object.keys(CATALOG.cards).filter((k) => !need.has(k));
  const take = (n: number): CopyCounts => Object.assign({}, ...others.splice(0, n).map((k) => own(k, 1)));
  take(4); // Card Inbox: in no folder and no deck
  const folder = (id: string, name: string, icon: 'binder' | 'topLoader', at: string) => ({ id, name, icon, useForDecks: true, createdAt: at, updatedAt: at });
  const folders: StoredFolders = {
    schemaVersion: 1,
    updatedAt: NOW,
    folders: [folder('binder', 'Main binder', 'binder', '2026-12-01T00:00:00.000Z'), folder('showcase', 'Showcase', 'topLoader', '2026-12-02T00:00:00.000Z')],
    placements: { binder: take(40), showcase: take(10) },
    copiesMigratedAt: NOW,
  };
  const collection: StoredCollection = { schemaVersion: 1, updatedAt: NOW, catalogVersion: CATALOG.catalogVersion, cards };
  const places = computePlaces({
    collection,
    tags: { schemaVersion: 3, updatedAt: NOW, tags: [], assignments: {} },
    folders,
    decks: [deck],
    locks: { schemaVersion: 3, updatedAt: NOW, locks: [] },
    catalog: CATALOG,
  });
  const master = Object.values(cards).reduce((n, c) => n + c.quantity, 0);
  return { deck, places, folders, master };
}

describe("SPEC-017 HOME-082, AC 21: Home's example numbers are what the app's own code gives (H-2000)", () => {
  it('HOME-082, HOME-042: names, codes and default printings match the card data, base variant with no chip', () => {
    for (const c of SIX) {
      const real = CATALOG.cards[c.cardKey];
      expect(real, c.name).toBeDefined();
      const p = CATALOG.printings[real.defaultPrintingId];
      expect({ name: displayName(real), id: real.defaultPrintingId, code: p.publicCode }).toEqual({ name: c.name, id: c.printingId, code: c.printingId });
      expect(c.printingId.split('/')[0]).toBe(c.code);
      expect(variantChipKey((p as { recordTypes?: string[] }).recordTypes, p.variant.kind, null), c.name).toBeNull();
      expect(p.variant.kind).toBe('base');
      expect(real.category, c.name).not.toBe('battlefield');
    }
  });

  it("HOME-082: picture addresses are Riot's own: host, path and file exactly, then the card data version", () => {
    const parts = (url: string | null) => {
      const m = /^(https:\/\/[^/]+\/public\/riftbound\/)([^/]+)(\/.+)$/.exec(url ?? '');
      if (!m) throw new Error(`Riot's picture address has a new shape: ${url}. Update PICTURE_BASE and card() in home-cards.ts.`);
      return { base: m[1], version: m[2], file: m[3] };
    };
    const pairs = SIX.map((c) => ({ name: c.name, real: parts(CATALOG.printings[c.printingId].art.thumbnailUrl), ours: parts(c.imageUrl) }));
    for (const { name, real, ours } of pairs) {
      expect(real.base, `${name}: update PICTURE_BASE in home-cards.ts`).toBe(PICTURE_BASE);
      expect(ours.file, name).toBe(real.file);
    }
    // After every file matched, so this alone fails when Riot only published new card data.
    for (const { real, ours } of pairs) {
      expect(ours.version, `Only the card data version changed: set PICTURE_VERSION in web/src/app/pages/home/home-cards.ts to '${real.version}'.`).toBe(real.version);
    }
    expect([...HERO_PICTURES, ...LEGEND_PICTURES]).toEqual(SIX.map((c) => c.imageUrl));
  });

  it('HOME-082: the deck is legal in Standard now and once every announced ban is in force, with every rule passed', () => {
    for (const asOf of [CHECKED, LAST_WAVE]) {
      const r = legality(asOf);
      expect(r.rules.filter((x) => x.status !== 'pass').map((x) => x.ruleId), asOf).toEqual([]);
      expect(r.verdict).toBe('legal');
      expect(r.upcomingBans).toEqual([]);
      expect(r.counts).toEqual({ main: 40, sideboard: 10, runes: 12, battlefields: 3 });
    }
  });

  it('HOME-082, HOME-042: no card Home names is banned, now or soon', () => {
    const names = [L.legend, L.champion, ...[...L.main, ...L.sideboard, ...L.runes, ...L.battlefields].map(([, name]) => name), ...SIX.map((c) => c.name)];
    for (const name of new Set(names)) {
      expect(standing(cardOf(name).cardKey).status, name).toBe('not-banned');
    }
  });

  it('AC 21: a ban of Hextech Ray, or a number off by 1, would fail these checks', () => {
    const banned = structuredClone(BANS) as BanListFile;
    const wave = banned.lists.find((l) => l.format === 'standard')!.waves[0] as { add: { name: string; kind: string }[] };
    wave.add.push({ name: HEXTECH_RAY.name, kind: 'card' });
    expect(legality(CHECKED, banned).verdict).toBe('illegal');
    expect(standing(HEXTECH_RAY.cardKey, banned).status).toBe('banned');
    expect({ ...EXAMPLE_DECK_STATS, counted: EXAMPLE_DECK_STATS.counted + 1 }).not.toEqual(computeDeckStats(NO_COPIES, CATALOG.cards));
  });

  it("HOME-082: the deck's stats: cards counted, average might, energy bars, domain split", () => {
    expect(EXAMPLE_DECK_STATS).toEqual(computeDeckStats(NO_COPIES, CATALOG.cards));
  });

  it('HOME-082, AC 21: 5 missing copies, wishlist counts 3 and 2, fan counts 0, 1 and 3 of 3', () => {
    const { deck, places } = example();
    const held = places.byDeck[DECK_ID].cards;
    expect(EXAMPLE_COUNTS.missing).toBe(5);
    expect(Object.values(held).reduce((n, h) => n + h.missing, 0)).toBe(EXAMPLE_COUNTS.missing);

    const input = { wishlist: emptyWishlist(NOW), decks: [deck], places, catalog: CATALOG, banStatus: () => ({ status: 'not-banned' }) as const };
    const { wishlist, result } = addMissing(input, DECK_ID, NOW);
    expect(result.addedCopies).toBe(EXAMPLE_COUNTS.missing);
    const view = computeWishlistView({ ...input, wishlist });
    expect(Object.fromEntries(view.entries.map((e) => [e.cardName, e.entry.want]))).toEqual({
      [FALLING_STAR.name]: EXAMPLE_COUNTS.wishlist.fallingStar,
      [WATCHER.name]: EXAMPLE_COUNTS.wishlist.watcher,
    });

    const fan = (key: string) => ({ owned: held[key].held, required: held[key].need });
    expect({ fallingStar: fan(FALLING_STAR.cardKey), watcher: fan(WATCHER.cardKey), hextechRay: fan(HEXTECH_RAY.cardKey) }).toEqual(EXAMPLE_COUNTS.fan);
    const { fallingStar, watcher, hextechRay } = EXAMPLE_COUNTS.fan;
    expect([fallingStar, watcher, hextechRay].map((c) => tileOwnership(c.owned, c.required).state)).toEqual(['none', 'partial', 'full']);
  });

  it('HOME-082, HOME-021: the place rail adds up to Master collection; Hextech Ray can be marked foil', () => {
    const { places, folders, master } = example();
    const c = EXAMPLE_COUNTS.places;
    expect(railRows(master, places, folders.folders).map((r) => r.count)).toEqual([c.master, c.inbox, c.decks, c.binder, c.showcase]);
    expect(c.inbox + c.decks + c.binder + c.showcase).toBe(c.master);
    expect(hasNonFoilVersion(CATALOG.printings[HEXTECH_RAY.printingId], null)).toBe(true);
    expect(places.byCard[HEXTECH_RAY.cardKey].rows.map((r) => [r.count, r.marks])).toEqual([[3, { f: 3 }]]);
    expect(places.byCard[WATCHER.cardKey].owned).toBe(1);
  });
});
