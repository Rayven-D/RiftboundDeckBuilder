/**
 * SPEC-006 section P (v0.23.1, DECK-110…128): the deck editor's draft as pure functions. No Angular, no storage, no
 * clock (the caller passes `now`). Every function returns a new deck and never changes its input (DECK-111: the draft
 * is the only thing the editor changes; nothing is written until Save, DECK-119).
 *
 * As built (H-711, see brain/05-Services/API Contracts.md "Deck editor"):
 * - The draft is a `UserDeck` copy; a new deck's draft has `id`, `createdAt` and `updatedAt` = '' until Save (DECK-124).
 * - Order is never changed: an added card goes to the end of its zone (DECK-112), a merged one keeps its place.
 */
import { displayName } from '../../core/cards/display-names';
import { ZONE_ORDER, zoneEntries } from '../../core/decks';
import type { CardKey, DeckCard, DeckZone, PlayableCard, SharedPool, UserDeck } from '../../core/decks';
import { availability } from '../../core/decks';
import { ZONE_LABEL } from '../deck-detail/detail-view';
import { DECK_LIST_ZONES, LIMITS, type FormatId } from '../storage/records';
import { initialHistory, withNewVersion } from '../deck-history/deck-history';

export type ListZone = (typeof DECK_LIST_ZONES)[number];
export type DraftZones = Pick<UserDeck, 'legend' | 'champion' | 'main' | 'sideboard' | 'runes' | 'battlefields'>;

/** DECK-118 / SPEC-002 LEGAL-F01: the deck formats a deck can store (Sealed and Draft are never deck formats). */
export const DECK_FORMATS: readonly { readonly id: FormatId; readonly name: string }[] = [
  { id: 'standard', name: 'Standard' },
  { id: '2v2', name: '2v2' },
];

export const formatName = (id: string): string => DECK_FORMATS.find((f) => f.id === id)?.name ?? id;

/** Editor strings (DECK-113, DECK-116, DECK-120, DECK-123, DECK-124, DECK-125; Brief H-706 B13). */
export const EDITOR_TEXT = {
  newDeckName: 'New deck',
  unsaved: 'Unsaved changes',
  needOneCard: 'Add at least one card to save.',
  noCards: 'No cards yet',
  lockedEdit: "Can't edit cards. This deck is locked.",
  lockedSave: "Can't save card changes. This deck is locked.",
  discardTitle: (name: string) => `Discard your changes to ${name}?`,
  discard: 'Discard changes',
  keep: 'Keep editing',
  conflict: 'This deck changed in another tab. Overwrite or reload?',
  nowLegend: (name: string) => `${name} is now the Legend.`,
  notOwned: 'Not owned',
  startEmpty: 'Start with a Legend or any card.',
  noCatalog: "Card search needs the card data, which isn't loaded.",
  edited: 'Edited',
  editedSpoken: 'Edited after adding from the tournament',
} as const;

// ---------------------------------------------------------------- zones of a card (DECK-113, DECK-114)

/** DECK-114: a card that may be the Chosen Champion (a Champion Unit that is not a Signature card). */
export function canBeChosenChampion(card: PlayableCard): boolean {
  const champion = card.category === 'champion' || (card.category === 'unit' && card.isChampionUnit !== false);
  return champion && card.isSignature !== true;
}

/**
 * DECK-113: where Add puts one copy. `legend` → Legend, `battlefield` → Battlefields, `rune` → Runes, everything else
 * (unit, spell, gear, champion, unknown) → Main Deck; never the Chosen Champion. A token cannot be added (null).
 */
export function defaultZone(card: PlayableCard): DeckZone | null {
  switch (card.category) {
    case 'legend':
      return 'legend';
    case 'battlefield':
      return 'battlefields';
    case 'rune':
      return 'runes';
    case 'token':
      return null;
    default:
      return 'main';
  }
}

/**
 * DECK-114: the zones a card may be in, in Riot order (OWN-011). A card the catalog doesn't know (null) is treated as
 * `unknown`: every zone (nothing is known, CARD-029).
 */
export function allowedZones(card: PlayableCard | null): DeckZone[] {
  if (!card || card.category === 'unknown') return [...ZONE_ORDER];
  switch (card.category) {
    case 'legend':
      return ['legend'];
    case 'battlefield':
      return ['battlefields'];
    case 'rune':
      return ['runes'];
    case 'token':
      return [];
    default:
      return ZONE_ORDER.filter((z) => z === 'main' || z === 'sideboard' || (z === 'champion' && canBeChosenChampion(card)));
  }
}

// ---------------------------------------------------------------- reading the draft

const isSlot = (z: DeckZone): z is 'legend' | 'champion' => z === 'legend' || z === 'champion';

export function entryOf(deck: DraftZones, zone: DeckZone, cardKey: CardKey): DeckCard | null {
  return zoneEntries(deck as UserDeck, zone).find((e) => e.cardKey === cardKey) ?? null;
}

/** Copies in one zone (heading counts, DECK-117). */
export function zoneCount(deck: DraftZones, zone: DeckZone): number {
  return zoneEntries(deck as UserDeck, zone).reduce((n, e) => n + e.qty, 0);
}

/** Every copy in the draft ("Deck (52)", Brief H-706 B2). */
export function totalCopies(deck: DraftZones): number {
  return ZONE_ORDER.reduce((n, z) => n + zoneCount(deck, z), 0);
}

/** DECK-125: the result badge `×n`, copies of the card in any zone of the draft. */
export function copiesInDeck(deck: DraftZones, cardKey: CardKey): number {
  let n = 0;
  for (const z of ZONE_ORDER) for (const e of zoneEntries(deck as UserDeck, z)) if (e.cardKey === cardKey) n += e.qty;
  return n;
}

/** The zones the card is in, in Riot order (Card details "In this deck", Brief H-706 B6). */
export function zonesOf(deck: DraftZones, cardKey: CardKey): DeckZone[] {
  return ZONE_ORDER.filter((z) => entryOf(deck, z, cardKey) !== null);
}

// ---------------------------------------------------------------- changes (DECK-112, DECK-115, DECK-116)

function withZone(deck: UserDeck, zone: DeckZone, entries: DeckCard[]): UserDeck {
  if (isSlot(zone)) return { ...deck, [zone]: entries[0] ?? null };
  return { ...deck, [zone]: entries };
}

function list(deck: UserDeck, zone: DeckZone): DeckCard[] {
  return zoneEntries(deck, zone).map((e) => ({ ...e }));
}

/** Adds `qty` copies into a list zone, merged with the card's entry there (DECK-021), else appended at the end. */
function mergeInto(deck: UserDeck, zone: ListZone, card: { cardKey: CardKey; name: string }, qty: number): UserDeck {
  const entries = list(deck, zone);
  const at = entries.findIndex((e) => e.cardKey === card.cardKey);
  if (at >= 0) entries[at] = { ...entries[at], qty: Math.min(LIMITS.maxDeckQty, entries[at].qty + qty) };
  else entries.push({ cardKey: card.cardKey, name: card.name, qty: Math.min(LIMITS.maxDeckQty, qty) });
  return withZone(deck, zone, entries);
}

/** Puts copies into any zone: a list zone merges; the Chosen Champion slot sends its old card to Main Deck (DECK-115). */
function putInto(deck: UserDeck, zone: DeckZone, card: { cardKey: CardKey; name: string }, qty: number): { deck: UserDeck; replaced: DeckCard | null } {
  if (!isSlot(zone)) return { deck: mergeInto(deck, zone, card, qty), replaced: null };
  const old = deck[zone];
  if (old?.cardKey === card.cardKey) return { deck, replaced: null };
  let out: UserDeck = { ...deck, [zone]: { cardKey: card.cardKey, name: card.name, qty: 1 } };
  if (old && zone === 'champion') out = mergeInto(out, 'main', old, 1); // DECK-115 / DECK-034 (b)
  // DECK-113 / DECK-033: one Legend per deck; the old Legend leaves the deck.
  return { deck: out, replaced: old && zone === 'legend' ? old : null };
}

export interface AddResult {
  readonly deck: UserDeck;
  /** The zone the copy went to; null = nothing added (a token, or the entry is at 999). */
  readonly zone: DeckZone | null;
  /** DECK-113: the Legend this add replaced (it left the deck). */
  readonly replacedLegend: DeckCard | null;
}

/**
 * DECK-112 / DECK-113: one copy into the card's default zone. No copy cap (a fourth copy or a banned card is a legality
 * problem, DECK-117), only the per-entry 999. Adding the Legend that is already the Legend changes nothing.
 */
export function addCard(deck: UserDeck, card: PlayableCard): AddResult {
  const zone = defaultZone(card);
  if (!zone) return { deck, zone: null, replacedLegend: null };
  if (!isSlot(zone) && (entryOf(deck, zone, card.cardKey)?.qty ?? 0) >= LIMITS.maxDeckQty) return { deck, zone: null, replacedLegend: null };
  if (zone === 'legend' && deck.legend?.cardKey === card.cardKey) return { deck, zone: null, replacedLegend: null };
  const r = putInto(deck, zone, card, 1);
  return { deck: r.deck, zone, replacedLegend: r.replaced };
}

/** Card details "Add to <zone>" (Brief H-706 B6): one copy into an allowed zone, as a move into it would put it. */
export function addToZone(deck: UserDeck, card: { cardKey: CardKey; name: string }, zone: DeckZone): MoveResult {
  if (!isSlot(zone) && (entryOf(deck, zone, card.cardKey)?.qty ?? 0) >= LIMITS.maxDeckQty) return { deck, replacedLegend: null };
  const r = putInto(deck, zone, card, 1);
  return { deck: r.deck, replacedLegend: r.replaced };
}

/** DECK-116 − / +: a list zone entry's quantity; below 1 removes the entry, above 999 stays 999. */
export function setQty(deck: UserDeck, zone: DeckZone, cardKey: CardKey, qty: number): UserDeck {
  if (isSlot(zone)) return qty < 1 ? removeEntry(deck, zone, cardKey) : deck;
  if (qty < 1) return removeEntry(deck, zone, cardKey);
  const entries = list(deck, zone);
  const at = entries.findIndex((e) => e.cardKey === cardKey);
  if (at < 0) return deck;
  entries[at] = { ...entries[at], qty: Math.min(LIMITS.maxDeckQty, Math.floor(qty)) };
  return withZone(deck, zone, entries);
}

/** DECK-116 Remove from deck: the whole entry, no confirmation. */
export function removeEntry(deck: UserDeck, zone: DeckZone, cardKey: CardKey): UserDeck {
  return withZone(deck, zone, list(deck, zone).filter((e) => e.cardKey !== cardKey));
}

export interface MoveResult {
  readonly deck: UserDeck;
  readonly replacedLegend: DeckCard | null;
}

/**
 * DECK-115 / DECK-116 Move to / Move 1 to: `count` copies (or the whole entry) from one zone to another, merged with
 * the card's entry there (DECK-021). Into Chosen Champion only one copy goes and a card already there goes to Main
 * Deck; into Legend (only offered for an unknown card, DECK-114) one copy goes and the old Legend leaves (DECK-113).
 */
export function moveCard(deck: UserDeck, from: DeckZone, cardKey: CardKey, to: DeckZone, count: number | 'all'): MoveResult {
  if (from === to) return { deck, replacedLegend: null };
  const entry = entryOf(deck, from, cardKey);
  if (!entry) return { deck, replacedLegend: null };
  const wanted = count === 'all' ? entry.qty : Math.max(1, Math.min(entry.qty, count));
  const moving = isSlot(to) ? 1 : wanted;
  const left = entry.qty - moving;
  let out = left > 0 ? setQty(deck, from, cardKey, left) : removeEntry(deck, from, cardKey);
  const r = putInto(out, to, entry, moving);
  out = r.deck;
  return { deck: out, replacedLegend: r.replaced };
}

// ---------------------------------------------------------------- what counts as a change (DECK-121)

function cardMultiset(deck: DraftZones): Map<string, number> {
  const m = new Map<string, number>();
  for (const z of ZONE_ORDER) {
    for (const e of zoneEntries(deck as UserDeck, z)) {
      const k = `${z}\n${e.cardKey}`;
      m.set(k, (m.get(k) ?? 0) + e.qty);
    }
  }
  return m;
}

/** DECK-121: the zones differ as sets of (zone, cardKey, qty), single slots included; order alone is no change. */
export function isCardChange(stored: DraftZones, draft: DraftZones): boolean {
  const a = cardMultiset(stored);
  const b = cardMultiset(draft);
  if (a.size !== b.size) return true;
  for (const [k, n] of a) if (b.get(k) !== n) return true;
  return false;
}

/**
 * DECK-120 / DECK-121: whether the draft has changes. An existing deck: a card change or a format change (DECK-118).
 * A new deck: any card in the draft (a typed name alone is not worth a leave warning, *design choice*).
 */
export function hasChanges(stored: UserDeck | null, draft: UserDeck): boolean {
  if (!stored) return totalCopies(draft) > 0;
  return isCardChange(stored, draft) || stored.format !== draft.format;
}

// ---------------------------------------------------------------- New deck (DECK-124)

/** DECK-124: an empty draft (`source.kind: 'user'`, `sourceFormat: 'manual'`, Standard); id and times come at Save. */
export function newDraft(catalogVersion: string): UserDeck {
  return {
    schemaVersion: 1,
    id: '',
    name: EDITOR_TEXT.newDeckName,
    format: 'standard',
    source: { kind: 'user', text: null, url: null },
    sourceFormat: 'manual',
    notes: '',
    createdAt: '',
    updatedAt: '',
    catalogVersion,
    legend: null,
    champion: null,
    main: [],
    sideboard: [],
    runes: [],
    battlefields: [],
  };
}

/**
 * DECK-124 / DECK-070: a new deck's name. The typed name (1–80 after trimming) wins; with none, the Legend's full
 * canonical name trimmed to 80; with no Legend, "New deck".
 */
export function newDeckName(legend: DeckCard | null, typed: string | null): string {
  const t = typed?.trim() ?? '';
  if (t) return t.slice(0, LIMITS.maxDeckName).trimEnd();
  if (legend) return legend.name.trim().slice(0, LIMITS.maxDeckName).trimEnd() || EDITOR_TEXT.newDeckName;
  return EDITOR_TEXT.newDeckName;
}

// ---------------------------------------------------------------- Save (DECK-119, DECK-122, DECK-124)

/**
 * DECK-119: the record Save writes. An existing deck keeps its `name`, `notes`, `source`, `sourceFormat`, `createdAt`
 * (and every other stored field) and takes the draft's zones and format, the current `catalogVersion`, `updatedAt` =
 * `now` (the store makes it monotonic, DECK-074) and, for a card change, `cardsEditedAt` = `now` (DECK-122). A new deck
 * gets its `id`, `createdAt` and `updatedAt` here (DECK-124); its first Save sets no `cardsEditedAt` (it was created,
 * not edited, *design choice*; only a tournament copy shows the chip anyway, OWN-124).
 * H-712: a card change records a version (DECK-130; a deck with no history first gets its baseline version 1, DECK-136);
 * a new deck starts with version 1 "Created" (DECK-136). A format-only change records none (DECK-134).
 */
export function savedRecord(
  stored: UserDeck | null,
  draft: UserDeck,
  o: { readonly id: string; readonly now: string; readonly catalogVersion: string; readonly name: string },
): UserDeck {
  const zones: DraftZones = {
    legend: draft.legend ? { ...draft.legend } : null,
    champion: draft.champion ? { ...draft.champion } : null,
    main: draft.main.map((e) => ({ ...e })),
    sideboard: draft.sideboard.map((e) => ({ ...e })),
    runes: draft.runes.map((e) => ({ ...e })),
    battlefields: draft.battlefields.map((e) => ({ ...e })),
  };
  if (!stored) {
    return {
      ...newDraft(o.catalogVersion),
      ...zones,
      id: o.id,
      name: o.name,
      format: draft.format,
      createdAt: o.now,
      updatedAt: o.now,
      history: initialHistory('created', o.now),
    };
  }
  const out: UserDeck = { ...structuredClone(stored), ...zones, format: draft.format, catalogVersion: o.catalogVersion, updatedAt: o.now };
  if (isCardChange(stored, draft)) {
    out.cardsEditedAt = o.now;
    out.history = withNewVersion(stored, zones, { savedAt: o.now, kind: 'edit' });
  }
  return out;
}

// ---------------------------------------------------------------- results (DECK-125)

/**
 * DECK-125 v0.36 / COPY-077 ownership text, as parts (H-1212, idea B): ["Own N", "M in deck"], plus "F free" when the
 * copies available to this deck differ from N; ["Not owned"] when N = 0. The first part is plain text, the others
 * are chips ("Own 3" [2 in deck] [1 free]).
 */
export function ownershipText(owned: number, inDeck: number, free: number): readonly string[] {
  if (owned <= 0) return [EDITOR_TEXT.notOwned];
  const base = [`Own ${owned}`, `${inDeck} in deck`];
  return free === owned ? base : [...base, `${free} free`];
}

/**
 * F of DECK-125 until SPEC-015 copies are built (H-721, H-722): the SPEC-008 copies available to this deck
 * (`availability(...).available`: owned for decks minus copies other decks hold by locks). A card no deck uses is not
 * in the pool, so all its owned-for-decks copies are free.
 */
export function freeCopies(pool: SharedPool | null, deckId: string, cardKey: CardKey, ownedForDecks: number): number {
  // SPEC-015 COPY-077 (H-722): after the copies migration F = availableTo(D, k) = held by this deck + free(k).
  if (pool?.places) {
    const held = pool.places.byDeck[deckId]?.cards[cardKey]?.held ?? 0;
    return held + (pool.places.byCard[cardKey]?.free ?? 0);
  }
  if (!pool || !pool.byCard[cardKey]) return ownedForDecks;
  return availability(pool, deckId, cardKey).available;
}

/** "Add Ion Arc to Main Deck" (DECK-125). */
export function addLabel(card: PlayableCard): string {
  const zone = defaultZone(card);
  const name = displayName(card);
  return zone ? `Add ${name} to ${ZONE_LABEL[zone]}` : `Add ${name}`;
}
