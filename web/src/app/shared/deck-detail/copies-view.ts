import type { PlaceRef, PlacesView } from '../../core/copies/types';
import type { OwnershipCard } from '../../core/decks';
import type { Folder, StoredTags } from '../storage/records';

/**
 * SPEC-005 OWN-142 / OWN-126 and SPEC-015 COPY-078, COPY-079 (H-722): the copies part of a card's details on Deck
 * detail, from the one `PlacesView` (OWN-141). Pure; the page passes it to `app-deck-card-content`.
 */

/** One shortfall line (COPY-079 (b)). `move` = the place a **Move here** takes from; `fill` = Fill with free copies. */
export interface ShortfallLine {
  text: string;
  fill?: boolean;
  move?: PlaceRef;
  /** The place's name, for the button's accessible name ("Move here from Main binder"). */
  placeName?: string;
}

import type { NotAvailableRow } from './detail-view';
export type { NotAvailableRow };

/**
 * H-1422 (RJ 2026-12-13, Copy Review K4, DECK-C6, DECK-C9): no "In this deck: x of y" line (the count is right above);
 * short shortfall lines ("1 free copy", "3 in Binder (not for decks)", "1 in Jinx Aggro"); a deck that holds copies is
 * listed under "owned but not available" only, unless Move here can take from it (then its line keeps the button).
 */
export interface DeckCardCopiesView {
  /** "1 × OGN-012", "1 × Printing not specified". */
  keyLines: string[];
  /** COPY-043: "1 tagged Collector, not counted". */
  excludedHeldLine: string | null;
  shortfall: ShortfallLine[];
  /** OWN-126 / COPY-078: null when hidden (u = 0 and e = 0). */
  notAvailable: { heading: string | null; rows: NotAvailableRow[]; excluded: string | null } | null;
}

export interface CopiesViewArgs {
  places: PlacesView;
  deckId: string;
  card: OwnershipCard;
  folders: readonly Folder[];
  tags: StoredTags | null;
  /** Moves are possible: this deck is unlocked, writable, and the folders record is readable (COPY-026, OWN-147). */
  canMove: boolean;
  /** OWN-147: the folders record could not be read; free counts and lines that need folders are hidden. */
  foldersUnreadable: boolean;
}

/** The SPEC-007 label of a copy key: the printing code where known, "Printing not specified" for `u`. */
function keyLabel(card: OwnershipCard, copyKey: string): string {
  if (copyKey === 'u') return 'Printing not specified';
  const row = [...card.printingsOwned, ...card.excludedPrintings].find((r) => r.printingId === copyKey);
  return row?.printingCode ?? copyKey.split('!')[0]; // CARD-082: never the part from "!"
}

export function deckCardCopies(a: CopiesViewArgs): DeckCardCopiesView | null {
  const k = a.card.cardKey;
  const h = a.places.byDeck[a.deckId]?.cards[k];
  const cp = a.places.byCard[k];
  if (!h) return null;
  const folderById = new Map(a.folders.map((f) => [f.id, f] as const));
  const tagLabel = (ids: readonly string[]) => a.tags?.tags.find((t) => t.id === ids[0])?.label ?? 'Exclude from decks';
  const me = (p: PlaceRef) => p.kind === 'deck' && p.deckId === a.deckId;

  const keyLines = Object.entries(h.heldByCopyKey)
    .filter(([, n]) => n > 0)
    .map(([ck, n]) => `${n} × ${keyLabel(a.card, ck)}`);
  let excludedHeldLine: string | null = null;
  if (h.heldExcluded > 0) {
    const row = cp?.rows.find((r) => me(r.place) && r.excluded);
    const n = h.heldExcluded;
    excludedHeldLine = `${n} tagged ${tagLabel(row?.excludedByTagIds ?? [])}, not counted`;
  }

  // COPY-079 (b): shortfall lines.
  const shortfall: ShortfallLine[] = [];
  if (h.missing > 0 && cp) {
    const f = a.foldersUnreadable ? 0 : Math.min(cp.free, h.missing);
    if (f > 0) shortfall.push({ text: `${f} free ${f === 1 ? 'copy' : 'copies'}`, fill: a.canMove });
    if (!a.foldersUnreadable) {
      // Folders not used for decks, in folder order.
      const perFolder = new Map<string, { n: number; movable: number }>();
      for (const r of cp.rows) {
        if (r.place.kind !== 'folder') continue;
        const fo = folderById.get(r.place.folderId);
        if (!fo || fo.useForDecks) continue;
        const x = perFolder.get(fo.id) ?? { n: 0, movable: 0 };
        x.n += r.count;
        if (!r.excluded) x.movable += r.count;
        perFolder.set(fo.id, x);
      }
      for (const [id, x] of perFolder) {
        const name = folderById.get(id)!.name;
        shortfall.push({
          text: `${x.n} in ${name} (not for decks)`,
          ...(a.canMove && x.movable > 0 ? { move: { kind: 'folder' as const, folderId: id }, placeName: name } : {}),
        });
      }
      // Excluded copies in places that allow decks (COPY-041 (c)), per first excluding tag.
      const tagged = new Map<string, number>();
      for (const r of cp.rows) {
        if (!r.excluded || r.place.kind === 'deck') continue;
        if (r.place.kind === 'folder' && !folderById.get(r.place.folderId)?.useForDecks) continue;
        const label = tagLabel(r.excludedByTagIds);
        tagged.set(label, (tagged.get(label) ?? 0) + r.count);
      }
      for (const [label, n] of tagged) shortfall.push({ text: `${n} tagged ${label}` });
    }
    // Other decks holding copies (Decks list order): only those Move here can take from (DECK-C9: the rest are in the
    // "owned but not available" list already).
    for (const o of h.otherDecks) {
      if (o.holds < 1 || !a.canMove || o.locked || a.places.byDeck[o.deckId]?.locked) continue;
      shortfall.push({ text: `${o.holds} in ${o.deckName}`, move: { kind: 'deck' as const, deckId: o.deckId }, placeName: o.deckName });
    }
  }

  // OWN-126 / COPY-078: owned but not available.
  let notAvailable: DeckCardCopiesView['notAvailable'] = null;
  if (cp) {
    const e = cp.rows.filter((r) => r.excluded && !me(r.place)).reduce((t, r) => t + r.count, 0);
    const u = Math.max(0, cp.owned - h.availableTo - e);
    if (u > 0 || e > 0) {
      const rows: NotAvailableRow[] = h.otherDecks
        .filter((o) => o.holds > 0)
        .map((o) => ({ deckId: o.deckId, name: o.deckName, attr: `Holds ${o.holds}`, locked: o.locked }));
      if (!a.foldersUnreadable) {
        for (const fo of a.folders) {
          if (fo.useForDecks) continue;
          const n = cp.rows.filter((r) => r.place.kind === 'folder' && r.place.folderId === fo.id && !r.excluded).reduce((t, r) => t + r.count, 0);
          if (n > 0) rows.push({ deckId: null, name: fo.name, attr: `${n} ${n === 1 ? 'copy' : 'copies'}`, note: 'Not used for decks', locked: false });
        }
      }
      notAvailable = { heading: u > 0 ? `${u} owned but not available` : null, rows, excluded: e > 0 ? `${e} excluded from decks` : null };
    }
  }

  return { keyLines, excludedHeldLine, shortfall, notAvailable };
}

/**
 * OWN-143: the Missing area shows Fill with free copies when the deck is unlocked and writable and at least one missing
 * card has free copies. Returns the number of copies the fill could move (Σ min(free, missing)).
 */
export function fillableCopies(places: PlacesView | undefined, deckId: string): number {
  const d = places?.byDeck[deckId];
  if (!d || d.locked) return 0;
  let n = 0;
  for (const h of Object.values(d.cards)) if (h.missing > 0) n += Math.min(places!.byCard[h.cardKey]?.free ?? 0, h.missing);
  return n;
}
