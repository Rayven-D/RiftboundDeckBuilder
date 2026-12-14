/**
 * Deck detail (`/decks/:id`, H-254): the display rules of SPEC-005 section L (OWN-110…119) and the header (OWN-010)
 * over the engine's `DeckOwnershipView` (core/decks, H-059 / H-155 / H-311). Pure: no Angular, no storage, no clock.
 * Every number here comes from the view as it is; nothing is recomputed (the completion percentage in particular is
 * `view.summary.completionPercent`, OWN-010 (f), OWN-101 (d)).
 */
import { ZONE_ORDER, formatIsoDate } from '../../core/decks';
import type { NotEvaluatedItem } from '../../core/legality/types';
import type {
  CardBan,
  CardUse,
  CollectionCatalogView,
  DeckOwnershipView,
  DeckZone,
  MissingLine,
  OwnedPrintingRow,
  OwnershipCard,
  UserDeck,
  ZoneSection,
} from '../../core/decks';
import { LIMITS } from '../storage/records';
import { initialHistory } from '../deck-history/history-shape';

/** OWN-011 section headings (Riot decklist order). */
export const ZONE_LABEL: Readonly<Record<DeckZone, string>> = {
  legend: 'Legend',
  champion: 'Chosen Champion',
  main: 'Main Deck',
  battlefields: 'Battlefields',
  runes: 'Runes',
  sideboard: 'Sideboard',
};

/** OWN-110 section bar link names (Decks Components §8). */
export const NAV_LABEL: Readonly<Record<DeckZone, string>> = {
  legend: 'Legend',
  champion: 'Champion',
  main: 'Main',
  battlefields: 'Battlefields',
  runes: 'Runes',
  sideboard: 'Sideboard',
};

/** DECK-085 export labels (the same as the engine's missing-list text). */
const EXPORT_LABEL: Readonly<Record<DeckZone, string>> = {
  legend: 'Legend:',
  champion: 'Champion:',
  main: 'Main Deck:',
  battlefields: 'Battlefields:',
  runes: 'Rune Pool:',
  sideboard: 'Sideboard:',
};

/**
 * Fixed texts of Deck detail (SPEC-005 OWN-015, 050…052, 061, 062, 111…119; DECK-082…084; Decks Components §14).
 * H-1422 (RJ 2026-12-13, Copy Review E6–E10, E8b, D6, K5): the short forms; no not-found sentence, no "This deck has no
 * cards." and no "No other deck uses this card." (those places stay empty).
 */
export const DETAIL_TEXT = {
  noCards: 'No cards to count',
  ownershipUnavailableLine: 'Ownership unavailable',
  ownershipUnavailable: 'Collection unreadable.',
  catalogNotLoaded: 'Card data not loaded',
  locksUnreadable: 'Locks unreadable.',
  banUnknown: 'Ban list unavailable.',
  readOnly: 'Saved by a newer version. View only.',
  notFoundHeading: 'Deck not found',
  /** OWN-119 (b): the polite status when the open deck is deleted elsewhere (wording not in the spec). */
  deletedElsewhere: 'This deck is no longer in your decks.',
  emptyZone: 'Empty',
  cardLeft: 'Card removed.',
  /** H-468 (10): the polite status when a card is selected in the desktop panel. */
  showing: (name: string) => `Showing ${name}`,
  cardLeftDialog: 'Card removed.',
  allAvailable: 'All cards available',
  unknownCard: 'Card no longer in the card data',
  notOwned: "You don't own this card",
  /** SPEC-015 COPY-080 / SPEC-005 OWN-143. */
  fillFree: 'Fill with free copies',
  /** SPEC-015 COPY-079 (b). */
  moveHere: 'Move here',
  missingCopied: 'Missing list copied',
  deckListCopied: 'Deck list copied',
  copyFailed: "Couldn't copy.",
  renamed: 'Deck renamed.',
  /** Not in the spec: a save that changed only the description or source. */
  changesSaved: 'Changes saved.',
  duplicated: 'Deck duplicated.',
  open: 'Open',
  deleted: 'Deck deleted.',
  undo: 'Undo',
  deleteLocked: 'Its locked cards will count toward your other decks again.',
  saveFailed: "Couldn't save. Try again.",
  /** DECK-094: the record changed since this page read it (another tab or device). */
  saveConflict: 'Deck changed elsewhere. Not saved.',
} as const;

// ---------------------------------------------------------------- header (OWN-010)

/** OWN-010 (f): the deck summary in the header. `percent` is `view.summary.completionPercent`, read as it is. */
export interface HeaderSummary {
  /** "34 of 66 copies available" / "… copies locked in" / "No cards to count" / "Ownership unavailable". */
  copies: string;
  /** OWN-101 (d): the completion percentage (not shown in the header since H-1422 DECK-C3; the meter shows it). */
  percent: number | null;
  /** "18 of 32 cards fully available"; null when R = 0 or ownership is unavailable. */
  cards: string | null;
}

export function headerSummary(view: DeckOwnershipView): HeaderSummary {
  const s = view.summary;
  if (!view.ownershipAvailable) {
    return { copies: DETAIL_TEXT.ownershipUnavailableLine, percent: null, cards: null };
  }
  if (s.copiesRequired === 0) return { copies: DETAIL_TEXT.noCards, percent: null, cards: null };
  return {
    copies: copiesLine(view),
    percent: s.completionPercent,
    cards: cardsLine(view),
  };
}

/**
 * OWN-156 (d) (H-788): the header's ownership meter, filled left to right by A / R (0…1, clamped), like OWN-100 (b).
 * null = no meter (text only): ownership unavailable (OWN-062) or R = 0. Never the only carrier of the state (OWN-037).
 */
export function ownershipMeter(view: DeckOwnershipView): number | null {
  const s = view.summary;
  if (!view.ownershipAvailable || s.copiesRequired <= 0) return null;
  return Math.min(1, Math.max(0, s.copiesAvailable / s.copiesRequired));
}

/** OWN-050: "F of C cards fully available"; singular when C is 1 ("1 of 1 card fully available", H-466). */
export function cardsLine(view: DeckOwnershipView): string {
  const s = view.summary;
  return `${s.cardsFullyAvailable} of ${s.cardsTotal} ${s.cardsTotal === 1 ? 'card' : 'cards'} fully available`;
}

/**
 * OWN-050 / SHARE-050: "A of R copies available", or "… copies locked in" in a locked deck; singular when
 * R is 1 ("1 of 1 copy available", H-521).
 */
export function copiesLine(view: DeckOwnershipView): string {
  const s = view.summary;
  const noun = s.copiesRequired === 1 ? 'copy' : 'copies';
  return `${s.copiesAvailable} of ${s.copiesRequired} ${noun} ${isLocked(view) ? 'locked in' : 'available'}`;
}

/** OWN-050: "X copies excluded from decks" when excluded copies would have filled a gap; else null. */
export function excludedLine(view: DeckOwnershipView): string | null {
  const n = view.summary.copiesExcludedRelevant;
  if (!view.ownershipAvailable || n <= 0) return null;
  return `${n} ${n === 1 ? 'copy' : 'copies'} excluded from decks`;
}

export function isLocked(view: DeckOwnershipView): boolean {
  return view.lock?.locked ?? false;
}

/** OWN-003 + OWN-104: the tournament player and the plain "Source" link (DECK-072: shown, never fetched). */
export function sourceParts(deck: UserDeck): { pilot: string | null; sourceUrl: string | null } {
  const s = deck.source;
  if (s.kind === 'tournament') return { pilot: s.pilot || null, sourceUrl: s.sourceUrl || null };
  return { pilot: null, sourceUrl: null };
}

// ---------------------------------------------------------------- sections (OWN-011, OWN-110)

/**
 * OWN-011 v0.42 (H-1212, idea B): the chips after a section label, "Main Deck" [39 cards] [12 available]; only
 * [39 cards] while unavailable. An empty section has [0 cards], with no "0 available" (H-466).
 */
export function sectionCounts(section: ZoneSection, view: DeckOwnershipView): string[] {
  const n = section.required;
  const cards = `${n} ${n === 1 ? 'card' : 'cards'}`;
  if (!view.ownershipAvailable || n === 0) return [cards];
  return [cards, `${section.allocated} ${isLocked(view) ? 'locked in' : 'available'}`];
}

/**
 * OWN-110 (v0.11, H-482): "Main 39", "Battlefields 0" (always a count); the single slots (Legend, Champion) show no
 * count when they hold their card and "Legend 0" / "Champion 0" only when empty (words, not colour alone).
 */
export function navLabel(section: ZoneSection): string {
  const label = NAV_LABEL[section.zone];
  const slot = section.zone === 'legend' || section.zone === 'champion';
  return slot && section.required > 0 ? label : `${label} ${section.required}`;
}

// ---------------------------------------------------------------- cards (OWN-033, OWN-111…115)

/** The key of one tile or row: one per `cardKey` per zone (OWN-040). */
export function cardId(card: Pick<OwnershipCard, 'zone' | 'cardKey'>): string {
  return `${card.zone}:${card.cardKey}`;
}

/** Every card in section order (OWN-111 (b), OWN-113 stepping). */
export function deckCards(view: DeckOwnershipView): OwnershipCard[] {
  return view.sections.flatMap((s) => s.cards);
}

/** OWN-111 (b): the first card in section order (normally the Legend), or null for an empty deck. */
export function firstCardId(view: DeckOwnershipView): string | null {
  const first = deckCards(view)[0];
  return first ? cardId(first) : null;
}

export function findCard(view: DeckOwnershipView, id: string | null): OwnershipCard | null {
  if (id === null) return null;
  return deckCards(view).find((c) => cardId(c) === id) ?? null;
}

/** The previous / next card in section order, or null at the ends. */
export function neighbourId(view: DeckOwnershipView, id: string, step: -1 | 1): string | null {
  const all = deckCards(view);
  const i = all.findIndex((c) => cardId(c) === id);
  if (i < 0) return null;
  const next = all[i + step];
  return next ? cardId(next) : null;
}

/** OWN-033 v0.42 (H-1212, B5): the count line and the optional deck-total line of a tile label (separate fields). */
export function labelParts(card: Pick<OwnershipCard, 'label' | 'labelTotal'>): { count: string; total: string | null } {
  return { count: card.label, total: card.labelTotal ?? null };
}

/**
 * OWN-158 (b) (R-03; Brief H-786 §3.1): the compact phone tile's short count, the label's count without its last word
 * ("2 of 3 available" → "2 of 3", "1 of 1 locked in" → "1 of 1"); the full label stays in the accessible name.
 */
export function shortCount(label: string): string {
  const m = /^\d[\d,]* of \d[\d,]*/.exec(label);
  return m ? m[0] : label;
}

/**
 * OWN-158 (b) / OWN-015: the compact phone tile's ban label, one short word that fits a 90 px tile ("Banned",
 * "Ban soon"; *default, proposed*, builder H-789). The dated text stays in the accessible name and the card sheet.
 */
export function shortBanText(ban: CardBan): string | null {
  if (ban.status === 'banned') return 'Banned';
  if (ban.status === 'upcoming') return 'Ban soon';
  return null;
}

/** OWN-015: the ban label text; null for not banned. Unknown reads "Ban status unknown" (dialog and names only). */
export function banText(ban: CardBan): string | null {
  switch (ban.status) {
    case 'banned':
      // H-1422 (Copy Review C33): "Banned", no date (OWN-150's placeholder-dated 2v2 ban reads the same).
      return 'Banned';
    case 'upcoming':
      // H-1422 (C33): "Banned from Jan 5", no year.
      return `Banned from ${formatIsoDate(ban.effective).replace(/, \d{4}$/, '')}`;
    case 'unknown':
      return 'Ban status unknown';
    default:
      return null;
  }
}

/** OWN-033 / SHARE-044 accessible name of a tile or row: name, zone, (unknown), label, lock icon, ban, preview. H-663:
 *  no other-deck part (the tile and row show none; the card dialog / panel has "Other decks using this card").
 *  H-665 (SHARE-094 (b), OWN-121 (a), proposal wording): a locked name adds "Locked in this deck" after the label. */
export function cardAccessibleName(card: OwnershipCard): string {
  const parts = [card.name, ZONE_LABEL[card.zone]];
  if (card.flags.includes('unknown-card')) parts.push('card no longer in the card data');
  if (card.label) parts.push(card.label);
  if (card.label && card.labelTotal) parts.push(card.labelTotal);
  if (card.nameLocked) parts.push(NAME_LOCKED_LABEL);
  const ban = banText(card.banStatus);
  if (ban) parts.push(lowerFirst(ban));
  if (card.flags.includes('preview')) parts.push('preview');
  return parts.join(', ');
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** OWN-042 v0.42 (H-1212, B5): one line per zone, "Main Deck 2 of 2", "Sideboard 0 of 1", when the card is in more
 *  than one zone; else []. */
export function allocationLines(card: OwnershipCard): string[] {
  const zones = ZONE_ORDER.filter((z) => card.allocationByZone[z]);
  if (zones.length < 2) return [];
  return zones.map((z) => {
    const a = card.allocationByZone[z]!;
    return `${ZONE_LABEL[z]} ${a.allocated} of ${a.required}`;
  });
}

/** SHARE-094 (b) proposal wording: the accessible name of a locked name's tile / row lock icon. */
export const NAME_LOCKED_LABEL = 'Locked in this deck';

/** SHARE-043 / OWN-042 "This deck" lines, word for word; "Locked in by this deck: H" when this deck has a name lock on
 *  the card (v0.6: per name, not per deck). */
export function breakdownLines(card: OwnershipCard): string[] {
  // H-1422 (RJ 2026-12-13, Copy Review K3): the short ledger; "Locked in 3" is *default, proposed* (no wording given).
  const lines = [
    `Owned ${card.ownedForDecks}${card.ownedExcluded > 0 ? ` (${card.ownedExcluded} excluded)` : ''}`,
    `Locked elsewhere ${card.lockedByOthers}`,
    `Available ${card.available}${card.extra > 0 ? ` (${card.extra} extra)` : ''}`, // OWN-024
    `Needs ${card.cardRequired}`,
  ];
  if (card.nameLocked) lines.push(`Locked in ${card.heldByThisDeck ?? 0}`);
  return lines;
}

/** OWN-041 v0.42 (H-1212): one printing row, e.g. "OGN-012 Foil ×1", "Printing not specified ×2"; its tags are chips
 *  (`printingRowTags`). */
export function printingRowText(row: OwnedPrintingRow): string {
  let head: string;
  if (row.kind === 'unassigned') head = 'Printing not specified';
  else if (row.kind === 'missing-printing') head = `Printing no longer found (${row.printingCode ?? row.printingId ?? '?'})`;
  else head = [row.printingCode ?? row.printingId ?? 'Unknown printing', row.variantLabel].filter(Boolean).join(' ');
  return `${head} ×${row.count}`;
}

/** OWN-041 v0.42: the excluding tags of a printing row, one chip each ("OGN-012 Foil ×1" [Collector]). */
export function printingRowTags(row: OwnedPrintingRow): readonly string[] {
  return row.excludedByTagNames;
}

/** Decks Components §12: the accessible name of a printing row's Collection link. */
export function printingRowLabel(row: OwnedPrintingRow): string {
  const head =
    row.kind === 'unassigned'
      ? 'Printing not specified'
      : row.kind === 'missing-printing'
        ? `Printing no longer found (${row.printingCode ?? row.printingId ?? '?'})`
        : (row.printingCode ?? row.printingId ?? 'Unknown printing');
  return `Show in Collection: ${head}, ${row.count} ${row.count === 1 ? 'copy' : 'copies'}`;
}

/** SHARE-043 v0.42 (H-1212, B3 + B2): the deck name, a muted second line "Needs 2" and a status chip
 *  [Locked, holds 2] / [Not locked]. */
export function otherUseParts(use: CardUse): { name: string; need: string; status: string } {
  return { name: use.deckName, need: `Needs ${use.need}`, status: use.locked ? `Locked, holds ${use.hold}` : 'Not locked' };
}

/** SHARE-043 as plain text (OWN-170 B6): "Jinx Aggro, needs 2, locked, holds 2" / "Draven Midrange, needs 3, not locked". */
export function otherUseText(use: CardUse): string {
  const p = otherUseParts(use);
  return `${p.name}, ${lowerFirst(p.need)}, ${lowerFirst(p.status)}`;
}

/** OWN-126 (H-713, today's model): the other decks holding copies of the card are the locked ones (SHARE-043's Y =
 *  `lockedByOthers`); copies excluded by a tag are their own line (COLL-081). Null when both are 0. H-722 / SPEC-015
 *  extends `rows` to every deck (and folders): only this function changes. Wording: the heading and row text are the
 *  spec's; "excluded from decks" is the spec's too. */
export interface NotAvailableView {
  heading: string | null;
  rows: NotAvailableRow[];
  excluded: string | null;
}

/** OWN-126 v0.42 (H-1212, B3): a deck (link) or folder row, the name left and the attribute ("Holds 2", "1 copy") muted
 *  at the right; a folder adds the muted second line "Not used for decks". */
export interface NotAvailableRow {
  /** A deck row links to the deck; a folder row is plain text. */
  deckId: string | null;
  name: string;
  attr: string;
  note?: string | null;
  locked: boolean;
}
export function notAvailableView(card: OwnershipCard): NotAvailableView | null {
  const u = card.lockedByOthers;
  const e = card.ownedExcluded;
  if (u <= 0 && e <= 0) return null;
  return {
    heading: u > 0 ? `${u} owned but not available` : null,
    rows: card.otherUses.filter((x) => x.locked && x.hold > 0).map((x) => ({ deckId: x.deckId, name: x.deckName, attr: `Holds ${x.hold}`, locked: true })),
    excluded: e > 0 ? `${e} excluded from decks` : null,
  };
}

/** OWN-016: the full art of the card's default printing (the tile shows the thumbnail). */
export function fullArtUrl(card: OwnershipCard, catalog: CollectionCatalogView | null): string | null {
  const c = card.card;
  if (!c || !catalog) return null;
  return catalog.printings[c.defaultPrintingId]?.art.fullUrl ?? null;
}

// ---------------------------------------------------------------- missing list (OWN-051…053)

export interface MissingGroup {
  zone: DeckZone;
  label: string;
  lines: MissingLine[];
}

/** OWN-051: the missing lines grouped by zone in section order. */
export function missingGroups(view: DeckOwnershipView): MissingGroup[] {
  return ZONE_ORDER.map((zone) => ({ zone, label: ZONE_LABEL[zone], lines: view.missing.filter((m) => m.zone === zone) })).filter(
    (g) => g.lines.length > 0,
  );
}

const WISHLIST_HEAD_END = 'to your wishlist.';

/**
 * H-1422 (RJ 2026-12-13, Copy Review DECK-C14): the Add to wishlist success notice names the cards only, "Added 3 cards
 * to your wishlist." (m = distinct cards added); the WISH-054 sentences after the first one are kept as they are.
 */
export function wishlistAddedText(addedCards: number, notice: string): string {
  const head = `Added ${addedCards} ${addedCards === 1 ? 'card' : 'cards'} to your wishlist.`;
  const end = notice.indexOf(WISHLIST_HEAD_END);
  return end < 0 ? head : head + notice.slice(end + WISHLIST_HEAD_END.length);
}

export function missingCopies(view: DeckOwnershipView): number {
  return view.missing.reduce((n, m) => n + m.missing, 0);
}

/** OWN-053 "Copy as one list": per cardKey, deck order of first appearance, `<total missing> <name>`, no labels. */
export function mergedMissingText(missing: readonly MissingLine[]): string {
  const totals = new Map<string, { name: string; n: number }>();
  for (const m of missing) {
    const t = totals.get(m.cardKey);
    if (t) t.n += m.missing;
    else totals.set(m.cardKey, { name: m.name, n: m.missing });
  }
  return [...totals.values()].map((t) => `${t.n} ${t.name}`).join('\n');
}

// ---------------------------------------------------------------- export, duplicate, rename (DECK-081, 084, 085)

/** DECK-085: Riot-style text, sections in order, `<qty> <canonical name>` in stored order, empty zones omitted. */
export function exportDeckText(deck: UserDeck, catalog: CollectionCatalogView | null): string {
  const name = (k: string, stored: string) => catalog?.cards[k]?.name ?? stored;
  return ZONE_ORDER.map((zone) => {
    const entries = zone === 'legend' || zone === 'champion' ? (deck[zone] ? [deck[zone]!] : []) : deck[zone];
    if (entries.length === 0) return null;
    return [EXPORT_LABEL[zone], ...entries.map((e) => `${e.qty} ${name(e.cardKey, e.name)}`)].join('\n');
  })
    .filter((s): s is string => s !== null)
    .join('\n\n');
}

/** DECK-085: `<name>.txt`, unsafe file-name characters replaced by `_`. */
export function exportFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const safe = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
  return `${safe || 'deck'}.txt`;
}

/**
 * DECK-084: a new deck with a new id, `<name> (copy)` within 80 characters (the original name is shortened so the
 * " (copy)" suffix stays), the same zones, notes and source, new timestamps and `duplicatedFrom`. Never locked
 * (SHARE-026: locks live in the lock store, not on the deck).
 */
export function duplicateDeck(deck: UserDeck, id: string, nowIso: string): UserDeck {
  const suffix = ' (copy)';
  const base = deck.name.slice(0, LIMITS.maxDeckName - suffix.length).trimEnd();
  const copy: UserDeck = {
    ...structuredClone(deck),
    id,
    name: `${base}${suffix}`,
    createdAt: nowIso,
    updatedAt: nowIso,
    duplicatedFrom: deck.id,
    // DECK-136 / DECK-138 (H-712): its own history, version 1 "Duplicated from <name>"; the original's is not copied.
    history: initialHistory('duplicated', nowIso, deck.name),
  };
  delete copy.forkedFrom; // DECK-143: a deck has at most one of duplicatedFrom / forkedFrom
  return copy;
}

/** The Rename dialog's fields (OWN-118 (a), DECK-081). */
export interface RenameForm {
  name: string;
  description: string;
  sourceText: string;
  sourceUrl: string;
}

export const RENAME_TEXT = {
  nameRequired: 'Give the deck a name.',
  nameTooLong: `Use at most ${LIMITS.maxDeckName} characters.`,
  descriptionTooLong: `Use at most ${LIMITS.maxDeckNotes.toLocaleString('en-US')} characters.`,
} as const;

export type RenameResult =
  | { ok: true; deck: UserDeck; nameChanged: boolean; changed: boolean; urlInvalid: boolean }
  | { ok: false; errors: Partial<Record<'name' | 'description' | 'source', string>> };

/**
 * OWN-118 / DECK-081 / DECK-073: validate the form and build the renamed record. Only `name`, `notes` and, for a
 * `kind: 'user'` deck, `source` change; a tournament deck's source is never touched (DECK-061). `sourceOf` is the
 * DECK-071 parser (Deck Import's `deckSource`), passed in so the rules stay in one place.
 */
export function applyRename(
  deck: UserDeck,
  form: RenameForm,
  sourceOf: (text: string, url: string) => { text: string | null; url: string | null; urlInvalid: boolean; error: string | null },
): RenameResult {
  const errors: Partial<Record<'name' | 'description' | 'source', string>> = {};
  const name = form.name.trim();
  if (name.length === 0) errors.name = RENAME_TEXT.nameRequired;
  else if (name.length > LIMITS.maxDeckName) errors.name = RENAME_TEXT.nameTooLong;
  const notes = form.description.trim();
  if (notes.length > LIMITS.maxDeckNotes) errors.description = RENAME_TEXT.descriptionTooLong;
  let source = deck.source;
  let urlInvalid = false;
  if (deck.source.kind === 'user') {
    const s = sourceOf(form.sourceText, form.sourceUrl);
    if (s.error) errors.source = s.error;
    urlInvalid = s.urlInvalid;
    source = { kind: 'user', text: s.text, url: s.url };
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const sourceChanged = JSON.stringify(source) !== JSON.stringify(deck.source);
  const nameChanged = name !== deck.name;
  const changed = nameChanged || notes !== deck.notes || sourceChanged;
  return { ok: true, deck: { ...deck, name, notes, source }, nameChanged, changed, urlInvalid };
}

/** DECK-091: a record newer than schemaVersion 1 is shown read-only (the same rule as `summarizeDeck`). */
export function isReadOnlyDeck(deck: { schemaVersion: number }): boolean {
  return deck.schemaVersion > 1;
}

/**
 * DECK-091: a stored record with a newer `schemaVersion` that still has the deck fields this page shows, or null.
 * The store refuses to read it (it is never overwritten); the page shows it read-only.
 */
export function newerDeckRecord(raw: string | null, id: string): UserDeck | null {
  if (raw === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== 'object' || v === null) return null;
  const d = v as Record<string, unknown>;
  const list = (k: string) => Array.isArray(d[k]) && (d[k] as unknown[]).every(isDeckCard);
  if (typeof d['schemaVersion'] !== 'number' || d['schemaVersion'] <= 1) return null;
  if (d['id'] !== id || typeof d['name'] !== 'string') return null;
  if (!list('main') || !list('sideboard') || !list('runes') || !list('battlefields')) return null;
  if (d['legend'] != null && !isDeckCard(d['legend'])) return null;
  if (d['champion'] != null && !isDeckCard(d['champion'])) return null;
  const source = d['source'] as UserDeck['source'] | undefined;
  return {
    ...(d as unknown as UserDeck),
    format: 'standard',
    notes: typeof d['notes'] === 'string' ? (d['notes'] as string) : '',
    source: source && (source.kind === 'user' || source.kind === 'tournament') ? source : { kind: 'user', text: null, url: null },
    legend: (d['legend'] as UserDeck['legend']) ?? null,
    champion: (d['champion'] as UserDeck['champion']) ?? null,
  };
}

function isDeckCard(v: unknown): boolean {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  return typeof c['cardKey'] === 'string' && typeof c['name'] === 'string' && Number.isInteger(c['qty']) && (c['qty'] as number) >= 1;
}

// ---------------------------------------------------------------- rule check (OWN-117)

export interface RuleCheckContent {
  /** OWN-151: "Rule check: Standard" / "Rule check: 2v2"; plain "Rule check" when no format is known. */
  title: string;
  label: string;
  verdict: 'legal' | 'illegal' | 'incomplete';
  /** LEGAL-R07 messages of failed rules (error violations, rule order). */
  failed: string[];
  /** DECK-052 reasons the deck was not fully checked. */
  notChecked: string[];
  /** H-676 / LEGAL-R09: the same reasons as `notEvaluatedItems`, shown as count lines with a disclosure (OWN-117). */
  notCheckedItems: NotEvaluatedItem[];
  /** DECK-051 wording, one line per banned / upcoming-banned card, with its zone. */
  banned: { text: string; zone: string; upcoming: boolean }[];
  /** OWN-151: `LegalityResult.notices`, one plain line each under the label (always empty while LEGAL-T04's is shelved). */
  notices: string[];
}

/**
 * Not in the spec: why the check could not run (the SPEC-002 data or the card data did not load; H-720 builds the
 * per-format check in `format-legality.ts`). Shown under "Not checked".
 */
export const RULE_CHECK_TEXT = {
  /** H-1422 (Copy Review D6): the short ban-list line. */
  noBans: 'Ban list unavailable.',
  noCatalog: "Card data didn't load, so the cards can't be checked.",
} as const;

/** OWN-117 Rule check headings, also used by the Deck Import review's legality block (DECK-051, H-344). */
export const RULE_CHECK_WORDS = {
  title: 'Rule check',
  /** OWN-151: the dialog title for one format. */
  titleFor: (formatName: string) => `Rule check: ${formatName}`,
  failed: 'Rules not met',
  notChecked: 'Not checked',
  banned: 'Banned cards',
} as const;

/** DECK-051 / DECK-053 ban lines, e.g. "Nocturne, Horrifying, banned since Nov 23, 2026". */
export const BAN_LINE_TEXT = {
  /** SPEC-005 OWN-150: a placeholder-dated 2v2 ban (`bannedSince: null`) has no date: "Master Yi, Wuju Bladesman, banned". */
  banned: (name: string, isoDate: string | null) => (isoDate ? `${name}, banned since ${formatIsoDate(isoDate)}` : `${name}, banned`),
  upcoming: (name: string, isoDate: string) => `${name}, will be banned from ${formatIsoDate(isoDate)}`,
} as const;


// ---------------------------------------------------------------- device setting (OWN-114)

/** OWN-114: Card view or List view, remembered on this device (never `rift.*`, never synced or cleared on sign-out). */
export type DeckViewMode = 'card' | 'list';
export const DECK_VIEW_KEY = 'deck-view';

export function parseViewMode(raw: string | null): DeckViewMode {
  return raw === 'list' ? 'list' : 'card';
}
