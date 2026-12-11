import type { Provider } from '@angular/core';
import type { CollectionCatalogView } from '../../decks';
import { CARD_SNAPSHOT } from '../card-data';
import type { CardSnapshotFile } from '../card-snapshot';

/**
 * Test helper: the card snapshot chunk (ADR-0013) as a spy, so specs never depend on what `data/cards.json` holds.
 * A rejecting `load` stands for a chunk that fails to load ("Card data couldn't load").
 */
export function provideCardSnapshot(load: () => Promise<CardSnapshotFile>): Provider {
  return { provide: CARD_SNAPSHOT, useValue: load };
}

/** A snapshot file holding the given catalog view, in the shape the ingest writes (live `lastUpdated` form, CARD-062). */
export function snapshotOf(catalog: CollectionCatalogView, lastUpdated = '2026-12-07T17:46:38.192749+00:00'): CardSnapshotFile {
  return {
    schemaVersion: '0.3',
    catalogVersion: catalog.catalogVersion,
    source: { lastUpdated },
    sets: [...catalog.sets],
    cards: Object.values(catalog.cards),
    printings: Object.values(catalog.printings),
  };
}
