/**
 * SPEC-017 HOME-042, HOME-080, HOME-082 (H-2000): Home's real cards, as static results. Home must not read card data at
 * run time (HOME-040), so what the app's own code gives for the example deck and collection is written down here, and
 * `home-cards.spec.ts` works it out again from `data/cards.json` and `data/banlist.json` and fails when a value differs.
 * Types only are imported: nothing here pulls in card data, a store or an engine.
 */
import type { DeckStats, StatsSegment } from '../../core/decks/deck-stats';

// ---------------------------------------------------------------- the six pictures

/** Riot's media host (SPEC-001 CARD-055: linked, never copied). */
export const PICTURE_BASE = 'https://map.rgpub.io/public/riftbound/';
/** The card data version in every picture address; a new one from Riot changes this line only (the test says so). */
export const PICTURE_VERSION = '1.5.23';

export interface HomeCard {
  readonly cardKey: string;
  /** The default printing. */
  readonly printingId: string;
  /** As the app shows it. */
  readonly name: string;
  /** 'OGN-009'. */
  readonly code: string;
  readonly imageUrl: string;
}

const card = (cardKey: string, name: string, code: string, setSize: number): HomeCard => ({
  cardKey,
  printingId: `${code}/${setSize}`,
  name,
  code,
  imageUrl: `${PICTURE_BASE}${PICTURE_VERSION}/media/en/${code.toLowerCase().replace('-', '')}${setSize}card_image_mockup.png`,
});

export const HEXTECH_RAY = card('hextech ray', 'Hextech Ray', 'OGN-009', 298);
export const FALLING_STAR = card('falling star', 'Falling Star', 'OGN-029', 298);
export const WATCHER = card('thousandtailed watcher', 'Thousand-Tailed Watcher', 'OGN-116', 298);
export const RIVEN = card('the exile', 'Riven, The Exile', 'RAD-149', 167);
export const KENNEN = card('heart of the tempest', 'Kennen, Heart of the Tempest', 'VEN-155', 166);
export const KAISA = card('daughter of the void', "Kai'Sa, Daughter of the Void", 'OGN-247', 298);

/** HOME-080 (a): asked for right after the first render, in this order. */
export const HERO_PICTURES: readonly string[] = [HEXTECH_RAY, FALLING_STAR, WATCHER].map((c) => c.imageUrl);
/** HOME-080 (b): asked for when a panel that shows them comes near the screen. */
export const LEGEND_PICTURES: readonly string[] = [RIVEN, KENNEN, KAISA].map((c) => c.imageUrl);

// ---------------------------------------------------------------- the example deck

type Entry = readonly [qty: number, name: string];

/**
 * A legal Standard deck: the 5th place list of the Regional Championship: Europe 2026 (Riot, Nov 11, 2026) with its
 * 3 Brynhir Thundersong, banned since Nov 23, 2026, replaced by 3 Void Seeker.
 */
export const EXAMPLE_DECK_LIST = {
  legend: KAISA.name,
  champion: "Kai'Sa, Survivor",
  main: [
    [1, 'Bellows Breath'],
    [3, 'Bilgewater Tracker'],
    [1, 'Brittle Steel'],
    [3, 'Falling Star'],
    [3, 'Hextech Ray'],
    [2, 'Lecturing Yordle'],
    [3, 'Noxus Hopeful'],
    [3, 'Plundering Poro'],
    [2, 'Singularity'],
    [2, 'Smoke Screen'],
    [3, 'Stupefy'],
    [3, 'Temporal Breach'],
    [2, 'The Empyrean'],
    [3, 'Thousand-Tailed Watcher'],
    [2, 'Time Warp'],
    [3, 'Void Seeker'],
  ] as readonly Entry[],
  sideboard: [
    [1, 'Bellows Breath'],
    [1, 'Brittle Steel'],
    [1, 'Decree of Insight'],
    [3, 'Decree of Rage'],
    [2, 'Ferrous Forerunner'],
    [1, 'Sprite Fountain'],
    [1, 'The Empyrean'],
  ] as readonly Entry[],
  runes: [
    [6, 'Fury Rune'],
    [6, 'Mind Rune'],
  ] as readonly Entry[],
  battlefields: [
    [1, 'Frozen Fortress'],
    [1, 'Rockfall Path'],
    [1, 'Void Gate'],
  ] as readonly Entry[],
} as const;

const seg = (domain: 'fury' | 'mind', copies: number): StatsSegment => ({
  kind: 'deck-domain',
  domains: [domain],
  label: domain === 'fury' ? 'Fury' : 'Mind',
  outsideDeck: false,
  copies,
});

/** Copies per energy, 1 to 8+. */
const FURY = [3, 4, 6, 4, 0, 0, 0, 0];
const MIND = [4, 8, 2, 0, 0, 2, 3, 4];

export const EXAMPLE_DECK_STATS: DeckStats = {
  counted: 40,
  notInCatalog: 0,
  noEnergy: 0,
  deckDomains: ['fury', 'mind'],
  bars: FURY.map((fury, i) => ({
    level: i + 1,
    plus: i === 7,
    copies: fury + MIND[i],
    segments: [seg('fury', fury), seg('mind', MIND[i])].filter((s) => s.copies > 0),
  })),
  averageMight: 1.8,
  distribution: [seg('fury', 17), seg('mind', 23)],
};

// ---------------------------------------------------------------- the example collection

/**
 * The example collection holds the deck without 3 Falling Star and 2 Thousand-Tailed Watcher, all in the deck, and
 * other cards in Card Inbox and two folders. Hextech Ray's 3 copies are foil.
 */
export const EXAMPLE_COUNTS = {
  /** Copies the deck still needs. */
  missing: 5,
  /** What adding the deck's missing cards puts on the wishlist. */
  wishlist: { fallingStar: 3, watcher: 2 },
  /** The hero's fan: copies in the deck, of what it needs. */
  fan: {
    fallingStar: { owned: 0, required: 3 },
    watcher: { owned: 1, required: 3 },
    hextechRay: { owned: 3, required: 3 },
  },
  /** The place rail: Master collection is the sum of the others. */
  places: { master: 115, inbox: 4, decks: 61, binder: 40, showcase: 10 },
} as const;
