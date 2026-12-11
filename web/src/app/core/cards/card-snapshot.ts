import type { CardSet, CollectionCatalogView, PlayableCard, Printing } from '../decks';

/** The snapshot schema this app reads: SPEC-001 0.5 writes `'0.3'` (pip-string stats, `riotName` / `subtitle`). */
export const SNAPSHOT_SCHEMA_VERSION = '0.3';

/**
 * The card snapshot file `data/cards.json` (ADR-0013 decision 2), as the services ingest writes it (SPEC-001 0.5
 * `CardSnapshot`, `services/src/domain/types.ts`). Only the fields the app reads are typed here; the rest
 * (`collector`, `media`, `recordTypes`, `extra`, …) passes through untouched.
 */
export interface CardSnapshotFile {
  schemaVersion: string;
  catalogVersion: string;
  /** Riot `data.lastUpdated` verbatim, e.g. '2026-12-07T17:46:38.192749+00:00' (CARD-062). */
  source: { lastUpdated: string; mediaBaseUrl?: string | null };
  sets: CardSet[];
  cards: PlayableCard[];
  printings: Printing[];
}

/**
 * ADR-0013 decision 3: the bundled snapshot as the catalog view the pages read (what `GET /api/sets` and the paged
 * `GET /api/cards` gave before: sets in `setOrder`, cards by `cardKey`, printings by `printingId`). Null when the
 * snapshot holds no cards (the placeholder before the first live ingest) or another schema than this app reads (its
 * fields would be misread): there is no card data to show, so the caller reports the catalog as failed, as it did when
 * `/api` could not be reached.
 */
export function catalogFromSnapshot(snapshot: CardSnapshotFile): CollectionCatalogView | null {
  if (snapshot.schemaVersion !== SNAPSHOT_SCHEMA_VERSION) return null;
  if (!Array.isArray(snapshot.cards) || snapshot.cards.length === 0) return null;
  const cards: Record<string, PlayableCard> = {};
  for (const card of snapshot.cards) cards[card.cardKey] = card;
  const printings: Record<string, Printing> = {};
  for (const p of snapshot.printings ?? []) printings[p.printingId] = p;
  const sets = [...(snapshot.sets ?? [])].sort((a, b) => a.setOrder - b.setOrder);
  return { catalogVersion: snapshot.catalogVersion, sets, cards, printings };
}
