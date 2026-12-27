// SPEC-001 CARD-087, CARD-088 (H-1770, H-1851): the server's `printingIds` and the browser's catalog say the same about
// which stored ids are one printing, and about which ids a printing's tags are read on (SPEC-007 COLL-020).
import { printingIds } from '@shared/printing-ids';
import type { StandInDoc } from '@shared/stand-ins';
import { printingOf, sameAsId } from '../../core/decks/printing-of';
import { tagTargets } from '../../core/decks/tag-targets';
import type { CollectionCatalogView, StoredCollection } from '../../core/decks/types';
import { withStandIns } from './stand-ins';
import { APHELIOS, ENTRIES, FURY, JARVAN, JARVAN_ID, ORIANNA, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from './testing/stand-in-fixtures';

const T0 = '2026-12-25T10:00:00.000Z';
const NEW = 'SFD-R01/221';
const R09 = 'SFD-R09';
const SHARED = 'RAD-179*/167';
const { [R01]: r01, ...rest } = ENTRIES;
/** TCGplayer renumbered R01 to R09. */
const RENUMBERED = listDoc({ s: { ...rest, [R09]: { ...r01, number: 'R09' } }, was: { [R01]: R09 } });
const REPLACED = catalogWith({ ...riotPrinting(NEW, FURY, RUNE), collectorNumber: 'R01' });
const TAKEN = catalogWith(riotPrinting(SHARED, JARVAN, 'RAD-176/167'));

const idsOf = (riot: CollectionCatalogView, doc: StandInDoc) => printingIds(Object.values(riot.printings), riot.sets.map((s) => s.code), doc);

const CASES: [string, CollectionCatalogView, StandInDoc][] = [
  ['the list as it is', REAL, listDoc()],
  ['the list off', REAL, listDoc({ enabled: false })],
  ['a renumbered stand-in', REAL, RENUMBERED],
  ['a renumbered stand-in, the list off', REAL, { ...RENUMBERED, enabled: false }],
  ['Riot added the printing under a new id', REPLACED, listDoc()],
  ['Riot added the printing under a new id, the list off', REPLACED, listDoc({ enabled: false })],
  ['Riot gave the id to another card', TAKEN, listDoc()],
  ['Riot gave the id to another card, the list off', TAKEN, listDoc({ enabled: false })],
  ['Riot added a signature under its own number', catalogWith(riotPrinting('RAD-300*/167', ORIANNA, REAL.cards[ORIANNA].defaultPrintingId)), listDoc()],
];

describe('CARD-088: the server and the browser agree on which ids are one printing (H-1770, H-1851)', () => {
  for (const [name, riot, doc] of CASES) {
    it(`CARD-088, COLL-020: ${name}`, () => {
      const { view } = withStandIns(riot, doc);
      const ids = idsOf(riot, doc);
      const wrong: string[] = [];
      const cards = new Set([...Object.values(doc.s).map((e) => e.cardKey), JARVAN, FURY]);
      const stored = new Set([...Object.keys(doc.s), ...Object.keys(doc.was), ...Object.values(view.printings).filter((p) => cards.has(p.cardKey)).map((p) => p.printingId), 'XXX-001']);
      for (const cardKey of cards)
        for (const id of [...stored].flatMap((x) => (x.includes('!') ? [x] : [x, `${x}!${cardKey}`]))) {
          if (ids.sameAs(cardKey, id) !== sameAsId(view, cardKey, id)) wrong.push(`${cardKey} ${id}: ${ids.sameAs(cardKey, id)}`);
          // Another card owns copies under the plain id, or none does.
          for (const other of [null, SHARED, R01]) {
            const cardsOwned: StoredCollection['cards'] = other ? { 'some other card': { quantity: 1, byPrinting: { [other]: 1 } } } : {};
            const collection: StoredCollection = { schemaVersion: 1, updatedAt: T0, catalogVersion: '', cards: cardsOwned };
            const web = tagTargets({ collection, catalog: view }, cardKey, id);
            const server = ids.tagIds(cardKey, id, (x) => x === other).map((x) => `p:${x}`);
            if (server[0] !== web[0] || [...server].sort().join() !== [...web].sort().join()) wrong.push(`${cardKey} ${id} tags: ${server.join()} / ${web.join()}`);
          }
        }
      expect(wrong).toEqual([]);
    });
  }

  it('CARD-088: for every printing Riot has now, its id stands for itself', () => {
    const ids = idsOf(REAL, listDoc());
    expect(Object.values(REAL.printings).filter((p) => ids.sameAs(p.cardKey, p.printingId) !== p.printingId)).toEqual([]);
  });

  it('CARD-088: an old and a new id are one; a taken id is only its own card’s', () => {
    expect(idsOf(REAL, RENUMBERED).sameAs(FURY, R01)).toBe(R09);
    expect(idsOf(REPLACED, listDoc()).sameAs(FURY, R01)).toBe(NEW);
    expect(idsOf(REPLACED, listDoc({ enabled: false })).sameAs(FURY, R01)).toBe(NEW);
    expect(idsOf(REAL, listDoc({ enabled: false })).sameAs(FURY, R01)).toBe(R01);
    const taken = idsOf(TAKEN, listDoc());
    expect([taken.sameAs(APHELIOS, SHARED), taken.sameAs(JARVAN, SHARED), taken.sameAs(JARVAN, JARVAN_ID)]).toEqual([`${SHARED}!${APHELIOS}`, SHARED, SHARED]);
    expect(printingOf(withStandIns(TAKEN, listDoc()).view, APHELIOS, SHARED)?.printingId).toBe(`${SHARED}!${APHELIOS}`);
  });

  it('COLL-020: a tag under the old id is on the copies under the new one, unless another card owns copies there', () => {
    const ids = idsOf(REAL, RENUMBERED);
    expect(ids.tagIds(FURY, R09, () => false)).toEqual(expect.arrayContaining([R09, R01]));
    expect(ids.tagIds(FURY, R09, (id) => id === R01)).not.toContain(R01);
  });
});
