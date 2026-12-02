import type { CollectionCatalogView, FormatName, LegalityVerdict, UserDeck } from '../../core/decks';
import type { LegalityData } from '../../core/legality/types';
import { formatLegality } from '../deck-detail/format-legality';

/**
 * SPEC-005 OWN-004, OWN-149 / OWN-150 (H-748): a Decks list tile's legality is its main format's SPEC-002 verdict,
 * the same call Deck detail makes (`formatLegality`, region `global`, `asOf` = today), so tile and detail agree.
 * Pure apart from the memo.
 *
 * Memo: one entry per deck content, format and day, kept per `LegalityData` and per catalog object (WeakMaps, so a
 * reloaded catalog or data set starts clean). The list model is rebuilt on every store change, and a rebuild with the
 * same decks must not run the engine again (a list of 100+ decks).
 */
export interface TileLegality {
  readonly legality: LegalityVerdict | null;
  readonly format: FormatName | null;
}

const MEMO = new WeakMap<LegalityData, WeakMap<CollectionCatalogView, Map<string, TileLegality>>>();
/** Bound on the entries per (data, catalog) pair; older decks fall out first. */
const MAX_ENTRIES = 2000;

/** Everything the engine reads from a deck: its format and its zones' cardKeys and quantities. */
function deckSignature(deck: UserDeck): string {
  const zone = (z: readonly { cardKey: string; qty: number }[]) => z.map((c) => `${c.cardKey}:${c.qty}`).join(',');
  return [deck.id, deck.format, deck.legend?.cardKey ?? '', deck.champion?.cardKey ?? '', zone(deck.main), zone(deck.sideboard), zone(deck.runes), zone(deck.battlefields)].join('|');
}

export function tileLegality(data: LegalityData | null, catalog: CollectionCatalogView | null, deck: UserDeck, asOf: string): TileLegality {
  // No data or catalog: "Not fully checked" (OWN-004), the same as Deck detail's `notComputed`.
  if (!data || !catalog) return { legality: null, format: null };
  let byCatalog = MEMO.get(data);
  if (!byCatalog) MEMO.set(data, (byCatalog = new WeakMap()));
  let memo = byCatalog.get(catalog);
  if (!memo) byCatalog.set(catalog, (memo = new Map()));
  const key = `${asOf}|${deckSignature(deck)}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const main = formatLegality(data, catalog, deck, deck.format, asOf);
  const out: TileLegality = { legality: main.result, format: main.result ? { id: deck.format, name: main.name } : null };
  if (memo.size >= MAX_ENTRIES) memo.delete(memo.keys().next().value as string);
  memo.set(key, out);
  return out;
}
