/**
 * Tests only (H-1764, H-1769): the committed card snapshot and a stand-in list (`prices/standins`) with invented prices
 * and product ids (900xxx). The codes are the examples of SPEC-001 ACs 24 to 36; which card is on `T1S-001/005` is ours.
 */
import type { StandInDoc, StandInEntry } from '@shared/stand-ins';
import committedSnapshot from '../../../../../../data/cards.json';
import { catalogFromSnapshot, type CardSnapshotFile } from '../../../core/cards/card-snapshot';
import type { CollectionCatalogView, Printing } from '../../../core/decks/types';

export const SNAPSHOT = committedSnapshot as unknown as CardSnapshotFile;
export const REAL: CollectionCatalogView = catalogFromSnapshot(SNAPSHOT)!;

export const FURY = 'fury rune';
export const RUNE = 'OGN-007/298';
export const R01 = 'SFD-R01';
export const JARVAN = 'exemplar of demacia';
export const JARVAN_ID = 'RAD-179*/167!exemplar of demacia';
export const APHELIOS = 'aphelios exalted';
export const ORIANNA = 'lady of clockwork';

const entry = (set: string, number: string, cardKey: string, id: number, extra: Partial<StandInEntry> = {}): StandInEntry => ({
  set,
  number,
  name: `product ${id}`,
  cardKey,
  id,
  f: 5,
  ...extra,
});

export const ENTRIES: Record<string, StandInEntry> = {
  [R01]: entry('SFD', 'R01', FURY, 900033, { n: 0.3, f: 0.9 }),
  'UNL-R01c': entry('UNL', 'R01c', FURY, 900034),
  'OGN-007b/298': entry('OGN', '007b/298', FURY, 900035),
  'RAD-171*/167': entry('RAD', '171*/167', ORIANNA, 900036),
  'RAD-179*/167': entry('RAD', '179*/167', APHELIOS, 900037),
  [JARVAN_ID]: entry('RAD', '179*/167', JARVAN, 900038),
  'OGN-276a/298': entry('OGN', '276a/298', 'aspirants climb', 900039, { promo: true }),
  'RAD-164a/167': entry('RAD', '164a/167', 'packed amphitheater', 900040, { promo: true }),
  'SGN-001/003': entry('SGN', '001/003', 'bashful bloom', 900041),
  'T1A-001/005': entry('T1A', '001/005', 'ambessa the wolf', 900042),
  'T1S-001/005': entry('T1S', '001/005', 'gust', 900043),
  'T1S-004/005': entry('T1S', '004/005', 'abandon', 900044),
  'KDA-001*/005': entry('KDA', '001*/005', 'ninetailed fox', 900045),
  'KDA-005/005': entry('KDA', '005/005', 'packed amphitheater', 900046),
};

export const listDoc = (over: Partial<StandInDoc> = {}): StandInDoc => ({
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  buildAt: '2026-12-24T20:06:31.000Z',
  syncedAt: '2026-12-24T21:00:00.000Z',
  s: ENTRIES,
  was: {},
  promo: [],
  ...over,
});

/** A Riot printing Riot adds later, with the looks of `like`. */
export function riotPrinting(printingId: string, cardKey: string, like: string): Printing {
  const [setCode, collectorNumber] = [printingId.slice(0, 3), printingId.slice(4)];
  return { ...REAL.printings[like], printingId, cardKey, setCode, collectorNumber, publicCode: printingId };
}

/** The snapshot file after Riot added printings. */
export function snapshotWith(...added: Printing[]): CardSnapshotFile {
  const ids = (cardKey: string) => added.filter((p) => p.cardKey === cardKey).map((p) => p.printingId);
  return {
    ...SNAPSHOT,
    cards: SNAPSHOT.cards.map((c) => (ids(c.cardKey).length ? { ...c, printingIds: [...c.printingIds, ...ids(c.cardKey)] } : c)),
    printings: [...SNAPSHOT.printings, ...added],
  };
}
export const catalogWith = (...added: Printing[]): CollectionCatalogView => catalogFromSnapshot(snapshotWith(...added))!;
