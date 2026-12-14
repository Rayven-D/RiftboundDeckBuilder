/**
 * SPEC-017 Home example data (HOME-020…HOME-024, HOME-040, HOME-042; Brief H-786 §1.4): one static constant per panel,
 * fed to the real shared components. Invented names, abstract placeholder art (`sampleCardArt`), no ids that exist in
 * a user's data. Nothing here is read from or written to a store, the cache or Firestore. No meta statistics (ADR-0003):
 * the stats describe the example deck's own cards only.
 */
import type { DeckTileSummary } from '../../core/decks';
import type { DeckStats, EnergyBar, StatsSegment } from '../../core/decks/deck-stats';
import type { WishlistEntryView } from '../../core/wishlist/types';
import type { CollectionTile } from '../../shared/collection/collection-view';
import type { DeckBand, RailRow } from '../../shared/collection/places-view';
import { CARD_INBOX, FOLDER_ICONS, IN_DECKS, MASTER, MASTER_NAME } from '../../shared/collection/places-view';
import { changeLines } from '../../shared/deck-history/deck-history';
import { sampleCardArt } from '../../shared/deck/sample-art';

/** The example deck's name everywhere on Home (HOME-020, HOME-021). */
export const EXAMPLE_DECK = 'Storm Control';

// ---------------------------------------------------------------- band 3: deck tile + compact stats (HOME-020)

/** 55 of 66 copies is 83% (rounded down, OWN-101); the Legend art is filled by the whole deck (OWN-100). */
export const EXAMPLE_DECK_TILE: DeckTileSummary = {
  deckId: 'home-example',
  name: `${EXAMPLE_DECK} (example)`,
  sourceLine: 'Example deck',
  sourceTitle: 'Example deck',
  sourceDates: null,
  legalityVerdict: 'legal',
  legalityLabel: 'Legal in Standard as of Dec 1, 2026',
  // H-1420 HOME-C2: the example tile shows no legality line.
  legalityShown: false,
  ownershipLine: '55 of 66 copies available',
  // H-1420 HOME-C3: no "Partly available" chip (the copies line and 83% say it); 'unavailable' renders no chip
  // (OWN-102) and changes nothing else on the tile.
  ownershipFilter: 'unavailable',
  lockBadge: null,
  updatedAt: '2026-11-30T18:40:00',
  legend: { name: 'Storm Caller', imageUrl: sampleCardArt('#2f8f6b', 1) },
  completionFill: 55 / 66,
  completionPercent: 83,
  bans: null,
  pilot: null,
  readOnly: false,
};

const seg = (domain: string, copies: number): StatsSegment => ({
  kind: 'deck-domain',
  domains: [domain],
  label: domain,
  copies,
  outsideDeck: false,
});

/** Energy 1…8+: 3, 6, 8, 5, 4, 2, 2, 1 (sum 31); Mind 18 + Chaos 13 per level. */
const MIND = [2, 4, 5, 3, 2, 1, 1, 0];
const CHAOS = [1, 2, 3, 2, 2, 1, 1, 1];

const bars: EnergyBar[] = MIND.map((m, i) => ({
  level: i + 1,
  plus: i === 7,
  copies: m + CHAOS[i],
  segments: [seg('Mind', m), seg('Chaos', CHAOS[i])].filter((s) => s.copies > 0),
}));

export const EXAMPLE_DECK_STATS: DeckStats = {
  counted: 31,
  notInCatalog: 0,
  noEnergy: 0,
  deckDomains: ['Mind', 'Chaos'],
  bars,
  averageMight: 2.4,
  distribution: [seg('Mind', 18), seg('Chaos', 13)],
};

// ---------------------------------------------------------------- band 4: places rail + one card tile (HOME-021)

const row = (
  sel: RailRow['sel'],
  icon: RailRow['icon'],
  name: string,
  count: number,
  folder: boolean,
): RailRow => ({ sel, icon, name, count, notForDecks: false, folder, label: `${name}, ${count} copies` });

/** 4 + 66 + 40 + 10 = 120. */
export const EXAMPLE_RAIL: readonly RailRow[] = [
  row(MASTER, 'stacks', MASTER_NAME, 120, false),
  row({ kind: 'none' }, 'inbox', CARD_INBOX, 4, false),
  row({ kind: 'decks' }, 'playing_cards', IN_DECKS, 66, false),
  row({ kind: 'folder', folderId: 'home-example-binder' }, FOLDER_ICONS.binder, 'Main binder', 40, true),
  row({ kind: 'folder', folderId: 'home-example-showcase' }, FOLDER_ICONS.topLoader, 'Showcase', 10, true),
];

export const EXAMPLE_ACTIVE_PLACE = MASTER;

export const EXAMPLE_COLLECTION_TILE: CollectionTile = {
  entryId: 'u:home-example-rally-banner',
  kind: 'unassigned',
  cardKey: 'home-example-rally-banner',
  name: 'Rally Banner',
  printingId: null,
  printingLabel: 'Example printing',
  details: null,
  rarityLine: null,
  count: 3,
  excluded: false,
  thumbnailUrl: sampleCardArt('#b8563a', 2),
  fullUrl: null,
  standIn: false,
  order: 0,
};

/** "2 in Storm Control" (COLL-115, one line COLL-122). */
export const EXAMPLE_DECK_BAND: DeckBand = { copies: 2, decks: [EXAMPLE_DECK] };

// ---------------------------------------------------------------- band 5: two wishlist tiles (HOME-022)

const wish = (id: string, name: string, color: string, seed: number, want: number, decks: number): WishlistEntryView => ({
  entry: {
    id,
    cardKey: id,
    printingId: id,
    anyPrinting: true,
    want,
    fromDecks: {},
    createdAt: '2026-11-30T00:00:00Z',
    updatedAt: '2026-11-30T00:00:00Z',
  },
  cardName: name,
  printingLabel: 'Any printing',
  imageUrl: sampleCardArt(color, seed),
  deckLinked: decks > 0,
  neededFor: Array.from({ length: decks }, (_, i) => ({ deckId: `home-example-${i}`, deckName: `Example deck ${i + 1}`, needs: 1 })),
  chipText: decks > 1 ? `Needed for ${decks} decks` : null,
  owned: 0,
  ownedThisPrinting: null,
  places: null,
  ban: 'unknown',
});

export const EXAMPLE_WISHLIST: readonly WishlistEntryView[] = [
  wish('home-example-hextech-ray', 'Hextech Ray', '#3f6fb8', 0, 2, 2),
  wish('home-example-storm-caller', 'Storm Caller', '#2f8f6b', 1, 1, 0),
];

// ---------------------------------------------------------------- band 6: lock badge + two version rows (HOME-023)

export interface ExampleVersion {
  readonly n: number;
  readonly current: boolean;
  readonly when: string;
  readonly lines: readonly string[];
}

/** Change lines in Version history's own format (DECK-130 `changeLines`). */
export const EXAMPLE_VERSIONS: readonly ExampleVersion[] = [
  {
    n: 3,
    current: true,
    when: 'Nov 30, 2026, 6:40 PM',
    lines: changeLines([
      { cardKey: 'home-example-storm-caller', zone: 'main', oldQty: 0, newQty: 2, name: 'Storm Caller' },
      { cardKey: 'home-example-rally-banner', zone: 'main', oldQty: 3, newQty: 1, name: 'Rally Banner' },
    ]),
  },
  {
    n: 2,
    current: false,
    when: 'Nov 28, 2026, 8:15 PM',
    lines: changeLines([{ cardKey: 'home-example-hextech-ray', zone: 'main', oldQty: 1, newQty: 2, name: 'Hextech Ray' }]),
  },
];
