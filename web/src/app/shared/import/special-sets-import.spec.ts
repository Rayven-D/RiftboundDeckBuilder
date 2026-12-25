/**
 * SPEC-003 0.41 IMP-055, IMP-064, IMP-069 (c), AC 83 (H-1769 part B): special-set codes in an import and in the
 * Collection export. Invented stand-in list on the committed card data.
 */
import type { CollectionCatalogView } from '../../core/decks/types';
import { exportCollectionCsv } from '../collection/export-csv';
import { withStandIns } from '../cards/stand-ins';
import { APHELIOS, FURY, JARVAN, JARVAN_ID, R01, REAL, RUNE, catalogWith, listDoc, riotPrinting } from '../cards/testing/stand-in-fixtures';
import { NO_TAGS } from '../deck-detail/copies-fixtures';
import type { CollectionCard, StoredCollection } from '../storage/records';
import { replaceCollection, resolveCollectionImport } from './collection-commit';
import { prepareDeckImport } from './deck-import';
import { parseCardText, readImportFile, sourceLines } from './parse-card-list';

const VIEW = withStandIns(REAL, listDoc()).view;
const OFF = withStandIns(REAL, listDoc({ enabled: false })).view;
const resolve = (text: string, catalog: CollectionCatalogView = VIEW) => resolveCollectionImport(parseCardText(text), catalog);
const issues = (r: ReturnType<typeof resolve>) => r.lines!.map((l) => l.issues.map((i) => i.code));

describe('SPEC-003 AC 83: special-set codes in an import (H-1769)', () => {
  const LINES = '1 Ahri, Nine-Tailed Fox KDA-001\n1 Packed Amphitheater KDA-005\n2 T1S-001/005';

  it('IMP-064, IMP-069 (c) / AC 83: with the list the three lines resolve to their stand-ins with no warning', () => {
    const r = resolve(LINES);
    expect(r.cards['ninetailed fox'].byPrinting).toEqual({ 'KDA-001*/005': 1 });
    expect(r.cards['packed amphitheater'].byPrinting).toEqual({ 'KDA-005/005': 1 });
    expect(r.cards['gust'].byPrinting).toEqual({ 'T1S-001/005': 2 });
    expect(issues(r)).toEqual([[], [], []]);
    expect(r.notes).toEqual([]);
  });

  it('IMP-069 (c) / AC 83: with the list off the named lines count with no printing and a warning; the code-only line is an error', () => {
    const r = resolve(LINES, OFF);
    expect(r.cards['ninetailed fox']).toMatchObject({ quantity: 1, byPrinting: {} });
    expect(r.cards['packed amphitheater']).toMatchObject({ quantity: 1, byPrinting: {} });
    expect(r.cards['gust']).toBeUndefined();
    expect(issues(r)).toEqual([['UNKNOWN_PRINTING'], ['UNKNOWN_PRINTING'], ['UNKNOWN_PRINTING']]);
    expect(r.lines!.map((l) => l.status)).toEqual(['resolved', 'resolved', 'error']);
  });

  it('IMP-064: T1A and T1S are read as set codes in any case; another "T1x" is not one', () => {
    expect(parseCardText('1 Gust t1s 001/005').entries[0].printing).toMatchObject({ collectorNumber: '001/005' });
    expect(resolve('1 Gust t1s 001/005').cards['gust'].byPrinting).toEqual({ 'T1S-001/005': 1 });
    expect(parseCardText('1 Gust T1X 001/005').entries[0]?.printing ?? null).toBeNull();
  });
});

describe('SPEC-003 IMP-067 (2), CARD-089 (b): the S spelling of a signed number two cards’ stand-ins share', () => {
  for (const code of ['RAD-179S/167', 'RAD 179s/167']) {
    it(`IMP-067 (2): with a name, ${code} is that card’s stand-in`, () => {
      const r = resolve(`1 Aphelios, Exalted ${code}\n2 Exemplar of Demacia ${code}`);
      expect(r.cards[APHELIOS]).toEqual({ quantity: 1, byPrinting: { 'RAD-179*/167': 1 } });
      expect(r.cards[JARVAN]).toEqual({ quantity: 2, byPrinting: { [JARVAN_ID]: 2 } });
      expect(r.toPick).toEqual([]);
    });
  }

  it('IMP-067 (2): the code alone waits for the user’s pick between the two cards; no ordinary printing is counted', () => {
    const r = resolve('1 RAD-179S/167');
    expect(r.cards).toEqual({});
    expect(issues(r)).toEqual([['AMBIGUOUS_PRINTING']]);
    expect(r.toPick[0].suggestions.map((s) => [s.cardKey, s.printingId])).toEqual([[APHELIOS, 'RAD-179*/167'], [JARVAN, JARVAN_ID]]);
  });

  it('IMP-067 (2), DECK-015: in a deck list the name decides too, and the code alone is asked', () => {
    const text = 'MainDeck:\n1 Aphelios, Exalted RAD-179S/167\n1 RAD-179S/167';
    const [named, alone] = prepareDeckImport(parseCardText(text), sourceLines(text), VIEW).lines;
    expect([named.card?.cardKey, named.attention, named.note]).toEqual([APHELIOS, null, null]);
    expect([alone.attention?.code, alone.choices.map((c) => c.cardKey).sort()]).toEqual(['AMBIGUOUS_PRINTING', [APHELIOS, JARVAN]]);
  });
});

describe('SPEC-003 IMP-049, IMP-055: Replace keeps the ids held for the same printing (CARD-088)', () => {
  const NEW = 'SFD-R01/221';
  const LATER = withStandIns(catalogWith({ ...riotPrinting(NEW, FURY, RUNE), collectorNumber: 'R01' }), listDoc()).view;
  const AT = '2026-12-25T10:00:00.000Z';
  const stored = (cardKey: string, card: CollectionCard): StoredCollection => ({ schemaVersion: 1, updatedAt: '2026-12-24T10:00:00.000Z', catalogVersion: '', cards: { [cardKey]: card } });
  const imported = (cardKey: string, card: CollectionCard) => ({ ...resolve(''), cards: { [cardKey]: card } });
  const after = (held: CollectionCard, file: CollectionCard, catalog: CollectionCatalogView | null = LATER) =>
    replaceCollection(imported(FURY, file), AT, stored(FURY, held), catalog).cards[FURY];

  it('IMP-055 / AC 85: 2 copies under SFD-R01 stay there; more than are held go under Riot’s id; fewer leave the held id', () => {
    const held = { quantity: 4, byPrinting: { [R01]: 2, [RUNE]: 2 } };
    expect(after(held, { quantity: 4, byPrinting: { [NEW]: 2, [RUNE]: 2 } })).toEqual(held);
    expect(after(held, { quantity: 5, byPrinting: { [NEW]: 3, [RUNE]: 2 } })).toEqual({ quantity: 5, byPrinting: { [R01]: 2, [NEW]: 1, [RUNE]: 2 } });
    expect(after(held, { quantity: 1, byPrinting: { [NEW]: 1 } })).toEqual({ quantity: 1, byPrinting: { [R01]: 1 } });
  });

  it('IMP-055: Riot’s id keeps its own copies first; another printing of the card never takes them', () => {
    const file = { quantity: 5, byPrinting: { [NEW]: 5 } };
    expect(after({ quantity: 3, byPrinting: { [R01]: 2, [NEW]: 1 } }, file)).toEqual({ quantity: 5, byPrinting: { [NEW]: 3, [R01]: 2 } });
    expect(after({ quantity: 3, byPrinting: { [RUNE]: 3 } }, file)).toEqual(file);
    // The list missing: the ids are not known to be one printing.
    expect(after({ quantity: 2, byPrinting: { [R01]: 2 } }, file, REAL)).toEqual(file);
  });

  it('IMP-083 (f) / AC 85: the marks are the file’s, on the ids that had them where they fit; none is kept from before', () => {
    const held = { quantity: 3, byPrinting: { [NEW]: 1, [R01]: 2 }, marks: { [R01]: { f: 1, p: 1 } } };
    expect(after(held, { quantity: 3, byPrinting: { [NEW]: 3 }, marks: { [NEW]: { f: 1 } } })).toEqual({ quantity: 3, byPrinting: { [NEW]: 1, [R01]: 2 }, marks: { [R01]: { f: 1 } } });
    expect(after(held, { quantity: 4, byPrinting: { [NEW]: 3 }, marks: { [NEW]: { f: 3 }, u: { p: 1 } } })).toEqual({
      quantity: 4,
      byPrinting: { [NEW]: 1, [R01]: 2 },
      marks: { [NEW]: { f: 1 }, [R01]: { f: 2 }, u: { p: 1 } },
    });
  });

  it('CARD-087 (d): an id Riot gave to another card stays the card’s own stored id', () => {
    const id = 'RAD-179*/167';
    const taken = withStandIns(catalogWith(riotPrinting(id, JARVAN, 'RAD-176/167')), listDoc()).view;
    const held = { quantity: 1, byPrinting: { [id]: 1 } };
    const file = { quantity: 1, byPrinting: { [`${id}!${APHELIOS}`]: 1 } };
    expect(replaceCollection(imported(APHELIOS, file), AT, stored(APHELIOS, held), taken).cards[APHELIOS]).toEqual(held);
  });
});

describe('SPEC-003 AC 83: export and re-import (H-1769)', () => {
  const owned: Record<string, Record<string, number>> = {
    'ambessa the wolf': { 'T1A-001/005': 2 },
    gust: { 'T1S-001/005': 1 },
    'ninetailed fox': { 'KDA-001*/005': 1 },
    [JARVAN]: { [JARVAN_ID]: 1 },
  };
  const out = (catalog: CollectionCatalogView, copies = owned) => {
    const cards = Object.fromEntries(Object.entries(copies).map(([k, byPrinting]) => [k, { quantity: Object.values(byPrinting).reduce((a, b) => a + b, 0), byPrinting }]));
    return exportCollectionCsv({ collection: { schemaVersion: 1, updatedAt: '', catalogVersion: '', cards }, tags: NO_TAGS, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} }, catalog });
  };
  const replaced = async (csv: string, catalog: CollectionCatalogView) => {
    const r = resolve((await readImportFile(new File([csv], 'owned.csv', { type: 'text/csv' }))).text, catalog);
    expect([r.toPick, r.leftOut]).toEqual([[], []]);
    return replaceCollection(r, '2026-12-25T10:00:00.000Z').cards;
  };

  it('IMP-055 rules 4, 6 / AC 83: the rows carry the special-set codes and no notice shows', () => {
    const { csv, notices } = out(VIEW);
    expect(notices).toEqual([]);
    const rows = csv.split('\r\n');
    expect(rows).toContain('2,"Ambessa, The Wolf T1A 001/005"');
    expect(rows).toContain('1,Gust T1S 001/005');
    expect(rows).toContain('1,"Ahri, Nine-Tailed Fox KDA 001*/005"');
  });

  it('IMP-055 / AC 83: Replace with that file gives the same printings with no issue, a code of two cards included', async () => {
    const file = await readImportFile(new File([out(VIEW).csv], 'owned.csv', { type: 'text/csv' }));
    const r = resolve(file.text);
    expect(issues(r).flat()).toEqual([]);
    const after = replaceCollection(r, '2026-12-25T10:00:00.000Z').cards;
    expect(Object.fromEntries(Object.entries(after).map(([k, c]) => [k, c.byPrinting]))).toEqual(owned);
  });

  for (const [name, catalog] of [['missing', REAL], ['off', OFF]] as const)
    it(`IMP-055, CARD-091, CARD-092 (H-1764): with the list ${name}, SFD-R01 and special-set codes are written from the saved id and come back with the list; Jarvan IV, OGN-276a and OGN-007b go by name and are in the notice`, async () => {
      const copies: typeof owned = {
        ...owned,
        [FURY]: { [RUNE]: 2, [R01]: 3, 'OGN-007b/298': 1 },
        'aspirants climb': { 'OGN-276a/298': 2 },
      };
      const { csv, notices, copies: written } = out(catalog, copies);
      const rows = csv.split('\r\n');
      for (const row of ['3,Fury Rune SFD R01', '1,Fury Rune', '2,Fury Rune OGN 007/298', "2,Aspirant's Climb", '1,"Jarvan IV, Exemplar of Demacia"', '1,Gust T1S 001/005', '2,"Ambessa, The Wolf T1A 001/005"', '1,"Ahri, Nine-Tailed Fox KDA 001*/005"'])
        expect(rows, row).toContain(row);
      expect(written).toBe(13);
      expect(notices).toEqual(['4 copies were saved without their printing.']); // 007b ×1, 276a ×2, Jarvan IV ×1

      const quantities = { 'ambessa the wolf': 2, gust: 1, 'ninetailed fox': 1, [JARVAN]: 1, [FURY]: 6, 'aspirants climb': 2 };
      const of = (cards: Awaited<ReturnType<typeof replaced>>) => Object.fromEntries(Object.entries(cards).map(([k, c]) => [k, c.quantity]));
      const still = await replaced(csv, catalog); // the list still missing or off: by name, nothing lost
      expect(of(still)).toEqual(quantities);
      expect(still[FURY].byPrinting).toEqual({ [RUNE]: 2 });
      const back = await replaced(csv, VIEW);
      expect(of(back)).toEqual(quantities);
      expect(back[FURY].byPrinting).toEqual({ [RUNE]: 2, [R01]: 3 });
      expect(back['aspirants climb'].byPrinting).toEqual({});
      expect(back[JARVAN].byPrinting).toEqual({});
      for (const k of ['ambessa the wolf', 'gust', 'ninetailed fox']) expect(back[k].byPrinting, k).toEqual(owned[k]);
    });

  it('IMP-055 rules 5a, 7, 9 / AC 84: with the list missing or off the file has these rows in this order and the notice; read without the list the codes warn, read with it the printings are back', async () => {
    const copies: typeof owned = { 'ambessa the wolf': { 'T1A-001/005': 1 }, [FURY]: { [R01]: 2, 'OGN-007b/298': 1 } };
    for (const catalog of [REAL, OFF]) {
      const { csv, notices } = out(catalog, copies);
      expect(csv.split('\r\n')).toEqual(['Quantity,Card Name', '1,Fury Rune', '2,Fury Rune SFD R01', '1,"Ambessa, The Wolf T1A 001/005"', '']);
      expect(notices).toEqual(['1 copy was saved without its printing.']);
      const { text } = await readImportFile(new File([csv], 'owned.csv', { type: 'text/csv' }));

      expect(issues(resolve(text, catalog)).flat()).toEqual(['UNKNOWN_PRINTING', 'UNKNOWN_PRINTING']);
      const still = await replaced(csv, catalog);
      expect([still[FURY].quantity, still[FURY].byPrinting]).toEqual([3, {}]);
      expect([still['ambessa the wolf'].quantity, still['ambessa the wolf'].byPrinting]).toEqual([1, {}]);

      expect(issues(resolve(text)).flat()).toEqual([]);
      const back = await replaced(csv, VIEW);
      expect([back[FURY].quantity, back[FURY].byPrinting]).toEqual([3, { [R01]: 2 }]); // the OGN-007b copy is unassigned
      expect([back['ambessa the wolf'].quantity, back['ambessa the wolf'].byPrinting]).toEqual([1, { 'T1A-001/005': 1 }]);
    }
  });

  it('IMP-055 rule 7, CARD-088 (4): no list, and Riot gave SFD-R01 to Body Rune: a Fury Rune copy under that id goes by name, is counted, and stays a Fury Rune', async () => {
    const taken = catalogWith(riotPrinting(R01, 'body rune', RUNE));
    const { csv, notices } = out(taken, { [FURY]: { [R01]: 2 } });
    expect(csv.split('\r\n')).toEqual(['Quantity,Card Name', '2,Fury Rune', '']);
    expect(notices).toEqual(['2 copies were saved without their printing.']);
    const after = await replaced(csv, taken);
    expect(Object.keys(after)).toEqual([FURY]);
    expect([after[FURY].quantity, after[FURY].byPrinting]).toEqual([2, {}]);
  });

  it('IMP-055: every Riot printing of the card data owned: the same file, count and notices with no list, the list off and a full list', () => {
    const copies: typeof owned = {};
    for (const p of Object.values(REAL.printings)) (copies[p.cardKey] ??= {})[p.printingId] = 1 + (p.printingId.length % 3);
    const plain = out(REAL, copies);
    expect(plain.csv.split('\r\n').length).toBeGreaterThan(1000);
    expect(out(OFF, copies)).toEqual(plain);
    expect(out(VIEW, copies)).toEqual(plain);
  });
});
