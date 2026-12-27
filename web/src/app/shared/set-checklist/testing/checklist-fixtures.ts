/** Tests only (H-1101): the catalog of SPEC-014 ACs 29 to 34. Card names are real; which number each has is the ACs' own. */
import type { CardSet, CollectionCatalogView, Printing } from '../../../core/decks/types';
import { catalogOf, fixtureCard } from '../../search/search-fixtures';

const SETS: CardSet[] = [
  { code: 'OGN', name: 'Origins', setOrder: 1, releaseStatus: 'released', printingCount: 6 },
  { code: 'RAD', name: 'Radiance', setOrder: 2, releaseStatus: 'released', printingCount: 1 },
];
const NEW_UNTIL: Record<string, string> = { OGN: '2025-07-25T16:00:00.000Z', RAD: '2026-09-01T16:00:00.000Z' };

export const ION = 'p:ion arc:OGN-012';
export const RAD1 = 'p:zap:RAD-001';

/** `standIns` false: the stand-in list is off (CARD-091), so the catalog has none of them. */
export function checklistCatalog(standIns = true): CollectionCatalogView {
  const catalog = catalogOf(
    [
      // Not in number order, so the grid has to sort.
      fixtureCard('Gust', { category: 'spell' }, [{ set: 'OGN', number: '131/298' }]),
      fixtureCard('Zap', { category: 'spell' }, [{ set: 'RAD', number: '001/167' }]),
      fixtureCard('Ion Arc', { category: 'spell' }, [{ set: 'OGN', number: '012/298' }]),
      fixtureCard('Sand Soldier', { category: 'token' }, [{ set: 'OGN', number: 'T01' }]),
      fixtureCard("Kai'Sa, Survivor", {}, [
        { set: 'OGN', number: '007a/298', variant: 'alt-art' },
        { set: 'OGN', number: '007/298', variant: 'base' },
        ...(standIns
          ? [
              { set: 'OGN', number: '007b/298', variant: 'alt-art' as const },
              { set: 'KDA', number: '001*/005', variant: 'base' as const },
            ]
          : []),
      ]),
    ],
    SETS,
  );
  const printings: Record<string, Printing> = {};
  const id = (p: Printing) => `p:${p.cardKey}:${p.setCode}-${p.collectorNumber.split('/')[0]}`;
  for (const p of Object.values(catalog.printings)) {
    const standIn = p.collectorNumber.startsWith('007b') || p.setCode === 'KDA';
    const made = {
      ...p,
      printingId: id(p),
      orientation: p.collectorNumber === 'T01' ? 'landscape' : 'portrait',
      newUntil: standIn ? null : NEW_UNTIL[p.setCode],
      ...(standIn ? { standIn: true as const } : {}),
      ...(p.setCode === 'KDA' ? { setName: 'K/DA Couture', setRank: 1004 } : {}),
    };
    printings[made.printingId] = made;
  }
  const cards = Object.fromEntries(
    Object.values(catalog.cards).map((c) => {
      const ids = c.printingIds.map((old) => id(catalog.printings[old]));
      return [c.cardKey, { ...c, printingIds: ids, defaultPrintingId: ids[0] }];
    }),
  );
  return { ...catalog, cards, printings };
}
