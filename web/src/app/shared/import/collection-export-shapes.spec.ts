/**
 * SPEC-003 0.27 (H-1163, H-1164; every rule *default, proposed*): collection exports read by column name (IMP-046 (a) to
 * (h), with IMP-040, 041, 043, 044, IMP-012), the code suffix words (IMP-064 (f), IMP-067), a set the card data lacks
 * (IMP-069 (c)) and the Legend alias beside a code (IMP-068 (a), (b)); ACs 66 to 72 on fixture F1. SPEC-003 0.28.1
 * (H-1168): the export Foil columns write `-Foil` (IMP-046 (b), (c)) and the foil and promo marks (IMP-083 (b), (d)).
 * Every CSV row here is invented, as the ACs give them; none comes from a real export.
 */
import type { CollectionCatalogView } from '../../core/decks/types';
import { addToCollection, commitNotice, resolveCollectionImport } from './collection-commit';
import { parseCardText, readImportFile, rowsToImport } from './parse-card-list';
import { fixtureF1 } from './testing/fixture-f1';

const AT = '2026-12-10T12:00:00.000Z';

async function upload(name: string, content: string) {
  const file = await readImportFile(new File([content], name, { type: 'text/csv' }));
  return { file, text: file.text, result: parseCardText(file.text, { upload: file.upload }) };
}

const resolve = (text: string, catalog: CollectionCatalogView = fixtureF1()) =>
  resolveCollectionImport(parseCardText(text), catalog);

const EXPORT_A = [
  'Variant Number,Card Name,Set,Set Prefix,Rarity,Variant Type,Variant Label,Foil,Quantity,Language,Condition,Grading Company,Grading Value,Grading Label,Notes',
  'OGN-007a,Fury Rune,,OGN,Common,Alt Art,,true,2,English,,,,,',
  'VEN-197,"Kennen, Heart of the Tempest",,VEN,Epic,Overnumbered,,false,1,French,Played,,,,',
  'OGN-169-Nexus,Gust,,OGN,Common,Promo,Event promo,true,3,English,,,,,',
  'KDA-042,Hextech Ray,,KDA,Rare,Standard Foil,,false,1,English,,,,,',
  'VEN-156*,Lightning Rush,,VEN,Showcase,Overnumbered Signed,,false,1,English,,,,,',
].join('\n');

const EXPORT_B = [
  'Normal Qty,Foil Qty,Card Name,Card ID,Set,Color,Rarity,Normal Price,Foil Price',
  '1,2,Fury Rune,OGN-007,Set name,Fury,Common,0.10,0.50',
  '0,1,Kennen Heart of the Tempest,VEN-155,Set name,Order / Chaos,Rare,1.00,3.00',
  '0,0,Gust,OGN-169,Set name,Chaos,Common,0.00,0.00',
  ',1,Hextech Ray,OGN-009-p,Promo set,,Rare,0.00,2.00',
].join('\n');

const EXPORT_C = ['CardId,Normal,Foil,Name,Set', 'OGN-007a,2,0,Fury Rune,Set name', 'VEN-113,1,1,Kennen Storm of Shuriken,Set name', 'OGN-169,x,1,Gust,Set name'].join('\n');

describe('SPEC-003 0.28.1 AC 66: shape A read by column name (IMP-046, IMP-041, IMP-064 (f), IMP-067, IMP-068 (a), IMP-069 (c), IMP-083 (b), (d))', () => {
  it('AC 66: the title row is skipped and the text box holds "<count> <name> <code>" lines, a Foil cell true adding -Foil; the format line names the column names', async () => {
    const { file, text, result } = await upload('exportA.csv', EXPORT_A);
    expect(text).toBe(
      ['2 Fury Rune OGN-007a-Foil', '1 Kennen, Heart of the Tempest VEN-197', '3 Gust OGN-169-Nexus-Foil', '1 Hextech Ray KDA-042', '1 Lightning Rush VEN-156*'].join('\n'),
    );
    expect(file.upload).toEqual({ fileName: 'exportA.csv', fileType: 'csv', exportShape: 'A' });
    expect(result.format).toBe('csv');
    expect(result.formatReason).toBe('uploaded file exportA.csv, read by its column names');
    expect(result.issues).toEqual([]);
  });

  it('AC 66: after resolution lines 1 and 2 have no issue, line 3 is a promo with no printing, line 4 (KDA) by name, line 5 VARIANT_UNMAPPED', async () => {
    const { result } = await upload('exportA.csv', EXPORT_A);
    const r = resolveCollectionImport(result, fixtureF1());
    expect(r.lines!.map((l) => [l.line, l.status, l.resolved?.cardKey, l.resolved?.printingId ?? null, l.resolved?.method, l.quantity, l.issues.map((i) => i.code)])).toEqual([
      [1, 'resolved', 'fury rune', 'OGN-007a/298', 'printing', 2, []],
      [2, 'resolved', 'heart of the tempest', 'VEN-197/166', 'printing', 1, []],
      [3, 'resolved', 'gust', null, 'printing', 3, ['UNKNOWN_PRINTING']],
      [4, 'resolved', 'hextech ray', null, 'exact', 1, ['UNKNOWN_PRINTING']],
      [5, 'resolved', 'lightning rush', 'VEN-156/166', 'printing', 1, ['VARIANT_UNMAPPED']],
    ]);
    expect(r.notes).toEqual([
      { line: 3, code: 'UNKNOWN_PRINTING', message: "OGN-169-Nexus-Foil is a promo the card data doesn't have, so it was added as Gust with no printing." },
      { line: 4, code: 'UNKNOWN_PRINTING', message: "KDA-042 isn't in the card data, so the card name was used." },
      { line: 5, code: 'VARIANT_UNMAPPED', message: "VEN-156* isn't in the card data, so the closest printing was used." },
    ]);
    expect([r.leftOut, r.toPick]).toEqual([[], []]);
  });

  it('AC 66 / IMP-046 (d): Language, Condition, Rarity, Variant Type and Variant Label change nothing (the French, Played row counts like the others)', async () => {
    const plain = await upload('exportA.csv', EXPORT_A);
    const changed = EXPORT_A.replace(',Epic,Overnumbered,,false,1,French,Played,', ',Common,Base,Label,false,1,German,Damaged,');
    expect(changed).not.toBe(EXPORT_A);
    const other = await upload('exportA.csv', changed);
    expect(other.text).toBe(plain.text);
    expect(resolveCollectionImport(other.result, fixtureF1()).cards).toEqual(resolveCollectionImport(plain.result, fixtureF1()).cards);
  });

  it('AC 66 / IMP-083 (j): the Foil cell changes no count, card, printing or message (only the mark)', async () => {
    const plain = await upload('exportA.csv', EXPORT_A);
    const noFoil = await upload('exportA.csv', EXPORT_A.replace(/,true,/g, ',false,'));
    const a = resolveCollectionImport(plain.result, fixtureF1());
    const b = resolveCollectionImport(noFoil.result, fixtureF1());
    const counts = (r: typeof a) => Object.fromEntries(Object.entries(r.cards).map(([k, c]) => [k, [c.quantity, c.byPrinting]]));
    expect(counts(a)).toEqual(counts(b));
    expect(a.notes.map((n) => n.code)).toEqual(b.notes.map((n) => n.code));
    expect([a.copies, a.cardCount]).toEqual([b.copies, b.cardCount]);
  });

  it('AC 66: committed with Add to an empty collection, the cards hold their counts, printings and marks and the notice reads "Added 8 copies of 5 cards."', async () => {
    const { result } = await upload('exportA.csv', EXPORT_A);
    const r = resolveCollectionImport(result, fixtureF1());
    const written = addToCollection(null, r, AT);
    expect(written.cards).toStrictEqual({
      'fury rune': { quantity: 2, byPrinting: { 'OGN-007a/298': 2 }, marks: { 'OGN-007a/298': { f: 2 } } },
      'heart of the tempest': { quantity: 1, byPrinting: { 'VEN-197/166': 1 } },
      gust: { quantity: 3, byPrinting: {}, marks: { u: { fp: 3 } } },
      'hextech ray': { quantity: 1, byPrinting: {} },
      'lightning rush': { quantity: 1, byPrinting: { 'VEN-156/166': 1 } },
    });
    expect(commitNotice('add', r, written)).toBe('Added 8 copies of 5 cards.');
  });

  it('IMP-046 (b): only a Foil cell exactly "true" (trimmed, any case) adds -Foil; false, empty and yes add nothing; an empty code cell loses the mark; a code already ending in -Foil gets no second one', () => {
    const title = ['Variant Number', 'Card Name', 'Foil', 'Quantity'];
    const line = (code: string, foil: string) => rowsToImport([title, [code, 'Gust', foil, '1']]).text;
    expect([' TRUE ', 'True', 'false', '', 'yes'].map((f) => line('OGN-169', f))).toEqual([
      '1 Gust OGN-169-Foil',
      '1 Gust OGN-169-Foil',
      '1 Gust OGN-169',
      '1 Gust OGN-169',
      '1 Gust OGN-169',
    ]);
    expect(line('', 'true')).toBe('1 Gust');
    expect(line('OGN-169-foil', 'true')).toBe('1 Gust OGN-169-foil');
  });
});

describe('SPEC-003 0.28.1 AC 67: shapes B and C write the foil count as its own line (IMP-046 (a), (c), (d); IMP-083 (d), (e))', () => {
  it('AC 67 (B): normal line then -Foil line; Legend alias without the comma; 0 + 0 is ZERO_QUANTITY; the promo has no printing; no price, colour or set cell is read', async () => {
    const { file, text, result } = await upload('exportB.csv', EXPORT_B);
    expect(text).toBe(
      ['1 Fury Rune OGN-007', '2 Fury Rune OGN-007-Foil', '1 Kennen Heart of the Tempest VEN-155-Foil', '0 Gust OGN-169', '1 Hextech Ray OGN-009-p-Foil'].join('\n'),
    );
    expect(file.upload.exportShape).toBe('B');
    expect(result.issues).toEqual([
      { line: 4, raw: '0 Gust OGN-169', code: 'ZERO_QUANTITY', severity: 'warning', message: 'Quantity is 0, so this line is skipped.' },
    ]);
    const r = resolveCollectionImport(result, fixtureF1());
    expect(r.lines!.map((l) => [l.line, l.resolved?.cardKey, l.resolved?.printingId ?? null, l.quantity, l.issues.map((i) => i.code)])).toEqual([
      [1, 'fury rune', 'OGN-007/298', 1, []],
      [2, 'fury rune', 'OGN-007/298', 2, []],
      [3, 'heart of the tempest', 'VEN-155/166', 1, []],
      [5, 'hextech ray', null, 1, ['UNKNOWN_PRINTING']],
    ]);
    expect(r.notes).toEqual([
      { line: 5, code: 'UNKNOWN_PRINTING', message: "OGN-009-p-Foil is a promo the card data doesn't have, so it was added as Hextech Ray with no printing." },
    ]);
    const prices = await upload('exportB.csv', EXPORT_B.replace(/0\.10,0\.50/, '99.00,1.00').replace('Set name,Fury', 'Other,Calm'));
    expect(prices.text).toBe(text);
  });

  it('AC 67 (B): committed with Add to an empty collection: Fury Rune 3 with 2 foil, Heart of the Tempest 1 foil, Hextech Ray 1 foil promo, no Gust; "Added 5 copies of 3 cards."', async () => {
    const { result } = await upload('exportB.csv', EXPORT_B);
    const r = resolveCollectionImport(result, fixtureF1());
    const written = addToCollection(null, r, AT);
    expect(written.cards).toStrictEqual({
      'fury rune': { quantity: 3, byPrinting: { 'OGN-007/298': 3 }, marks: { 'OGN-007/298': { f: 2 } } },
      'heart of the tempest': { quantity: 1, byPrinting: { 'VEN-155/166': 1 }, marks: { 'VEN-155/166': { f: 1 } } },
      'hextech ray': { quantity: 1, byPrinting: {}, marks: { u: { fp: 1 } } },
    });
    expect(commitNotice('add', r, written)).toBe('Added 5 copies of 3 cards.');
  });

  it('AC 67 (C): normal then -Foil line; Kennen, Storm of Shuriken by the name without its comma (merged 2, 1 foil); an "x" normal cell is written as it is (MISSING_QUANTITY)', async () => {
    const { file, text, result } = await upload('exportC.csv', EXPORT_C);
    expect(text).toBe(['2 Fury Rune OGN-007a', '1 Kennen Storm of Shuriken VEN-113', '1 Kennen Storm of Shuriken VEN-113-Foil', 'x Gust OGN-169'].join('\n'));
    expect(file.upload.exportShape).toBe('C');
    expect(result.issues.map((i) => [i.line, i.code])).toEqual([[4, 'MISSING_QUANTITY']]);
    const r = resolveCollectionImport(result, fixtureF1());
    expect(r.lines!.map((l) => [l.line, l.resolved?.cardKey, l.resolved?.printingId, l.quantity, l.issues])).toEqual([
      [1, 'fury rune', 'OGN-007a/298', 2, []],
      [2, 'kennen storm of shuriken', 'VEN-113/166', 1, []],
      [3, 'kennen storm of shuriken', 'VEN-113/166', 1, []],
    ]);
    expect(r.cards['kennen storm of shuriken']).toStrictEqual({ quantity: 2, byPrinting: { 'VEN-113/166': 2 }, marks: { 'VEN-113/166': { f: 1 } } });
  });
});

describe('SPEC-003 0.28 IMP-046 (c) count cases (H-1163, H-1168)', () => {
  const lineOf = (title: string, row: string) => rowsToImport([title.split(','), row.split(',')]).text;
  const B = 'Normal Qty,Foil Qty,Card Name,Card ID';

  it('IMP-046 (c): with a code, 1 and 2 → normal line then foil line; 0 and 1 → only the foil line; 2 and 0 → only the normal line; a code ending in -Foil gets none added', () => {
    expect(lineOf(B, '1,2,Gust,OGN-169')).toBe('1 Gust OGN-169\n2 Gust OGN-169-Foil');
    expect(lineOf(B, '0,1,Gust,OGN-169')).toBe('1 Gust OGN-169-Foil');
    expect(lineOf(B, '2,0,Gust,OGN-169')).toBe('2 Gust OGN-169');
    expect(lineOf(B, ',1,Gust,OGN-169')).toBe('1 Gust OGN-169-Foil');
    expect(lineOf(B, '0,1,Gust,OGN-169-FOIL')).toBe('1 Gust OGN-169-FOIL');
  });

  it('IMP-046 (c): with an empty code cell the row stays one line with the sum (unmarked): 1 and 1 → 2', () => {
    expect(lineOf(B, '1,1,Gust,')).toBe('2 Gust');
    expect(lineOf(B, '0,2,Gust,')).toBe('2 Gust');
  });

  it('IMP-046 (c): both count cells empty → no quantity, MISSING_QUANTITY', () => {
    const text = lineOf(B, ',,Gust,OGN-169');
    expect(text).toBe('Gust OGN-169');
    expect(parseCardText(text, { upload: { fileName: 'b.csv', fileType: 'csv', exportShape: 'B' } }).issues.map((i) => i.code)).toEqual(['MISSING_QUANTITY']);
  });

  it('IMP-046 (c): an "x" cell is written as it is (normal first, then foil) → MISSING_QUANTITY; "-1" → BAD_QUANTITY', () => {
    expect(lineOf(B, '1,x,Gust,OGN-169')).toBe('x Gust OGN-169');
    expect(parseCardText('x Gust OGN-169').issues.map((i) => i.code)).toEqual(['MISSING_QUANTITY']);
    expect(lineOf(B, '-1,2,Gust,OGN-169')).toBe('-1 Gust OGN-169');
    expect(parseCardText('-1 Gust OGN-169').issues.map((i) => i.code)).toEqual(['BAD_QUANTITY']);
  });

  it('IMP-046 (c): a count above 999 → that line is BAD_QUANTITY; with no code a sum above 999 too', () => {
    const text = lineOf(B, '1000,2,Gust,OGN-169');
    expect(text).toBe('1000 Gust OGN-169\n2 Gust OGN-169-Foil');
    expect(parseCardText(text).issues.map((i) => [i.line, i.code])).toEqual([[1, 'BAD_QUANTITY']]);
    expect(lineOf(B, '600,400,Gust,')).toBe('1000 Gust');
  });

  it('IMP-046 (c): shape A writes its one count cell as it is (3, 0 → ZERO_QUANTITY, 2.5 → BAD_QUANTITY, empty → MISSING_QUANTITY)', () => {
    const A = 'Variant Number,Card Name,Quantity';
    expect(['3', '0', '2.5', ''].map((q) => lineOf(A, `OGN-169,Gust,${q}`))).toEqual(['3 Gust OGN-169', '0 Gust OGN-169', '2.5 Gust OGN-169', 'Gust OGN-169']);
    expect(['0 Gust OGN-169', '2.5 Gust OGN-169', 'Gust OGN-169'].map((t) => parseCardText(t).issues[0].code)).toEqual([
      'ZERO_QUANTITY',
      'BAD_QUANTITY',
      'MISSING_QUANTITY',
    ]);
  });

  it('IMP-046 (a): shapes are tried A before C (a title row with both key sets is shape A); titles compare trimmed, any case, inner spaces collapsed', () => {
    const both = rowsToImport([
      ['Variant Number', 'Quantity', 'CardId', 'Normal', 'Foil', 'Card Name', 'Name'],
      ['OGN-169', '2', 'VEN-155', '5', '5', 'Gust', 'Other'],
    ]);
    expect(both).toEqual({ text: '2 Gust OGN-169', exportShape: 'A' });
    expect(rowsToImport([[' variant   NUMBER ', 'QUANTITY', 'card name'], ['OGN-169', '1', 'Gust']]).exportShape).toBe('A');
  });
});

describe('SPEC-003 0.27 AC 68: other files stay positional (IMP-046 (a), (h), IMP-040, IMP-041)', () => {
  it('AC 68: AC 13\'s my.csv (Quantity,Card Name) matches no shape: reason "uploaded file my.csv", no exportShape', async () => {
    const { file, result } = await upload('my.csv', 'Quantity,Card Name\n3,Gust\n');
    expect(file.upload).toEqual({ fileName: 'my.csv', fileType: 'csv' });
    expect(result.formatReason).toBe('uploaded file my.csv');
  });

  it('AC 68: codes.csv (Variant Number,Card Name, no Quantity) skips its title row (IMP-041) and line 1 "OGN-169, Gust" is MISSING_QUANTITY', async () => {
    const { text, result, file } = await upload('codes.csv', 'Variant Number,Card Name\nOGN-169,Gust\n');
    expect(text).toBe('OGN-169, Gust');
    expect(file.upload.exportShape).toBeUndefined();
    expect(result.issues.map((i) => [i.line, i.code])).toEqual([[1, 'MISSING_QUANTITY']]);
  });
});

describe('SPEC-003 0.27 AC 69: odd rows in a recognised file (IMP-046 (b))', () => {
  it('AC 69: a row longer than the title row is joined with ", " (MISSING_QUANTITY); no code and no name is not written; no name is a code-only line', async () => {
    const csv = ['CardId,Normal,Foil,Name,Set', 'OGN-169,1,0,Gust,Extra,Cell', ',2,0,,', 'VEN-155,1,0,,Set name'].join('\n');
    const { text, result } = await upload('exportC.csv', csv);
    expect(text).toBe('OGN-169, 1, 0, Gust, Extra, Cell\n1 VEN-155');
    expect(result.issues.map((i) => [i.line, i.code])).toEqual([[1, 'MISSING_QUANTITY']]);
    const r = resolveCollectionImport(result, fixtureF1());
    expect(r.lines!.map((l) => [l.line, l.inputName, l.resolved?.cardKey, l.resolved?.printingId, l.issues])).toEqual([
      [2, undefined, 'heart of the tempest', 'VEN-155/166', []],
    ]);
  });

  it('IMP-046 (b): an empty code cell gives "<count> <name>"; a code cell that is no printing code stays at the end of the name', () => {
    const title = ['Variant Number', 'Card Name', 'Quantity'];
    expect(rowsToImport([title, ['', 'Gust', '2']]).text).toBe('2 Gust');
    expect(rowsToImport([title, ['n/a', 'Gust', '2']]).text).toBe('2 Gust n/a');
  });
});

describe('SPEC-003 0.27 AC 70: suffix words on pasted lines (IMP-064 (f), IMP-067, IMP-069)', () => {
  const AC70 = ['1 OGN-169-p', '2 Fury Rune OGN-007a-Foil', '1 Heart of the Tempest VEN-197-STAR', '1 Gust OGN-169-Promo', '1 OGN-999-p'].join('\n');

  it('AC 70 / IMP-064 (f): the suffix word is kept in the hint (lower case), not in the collector number; -Foil sets foil; -Promo is no suffix word', () => {
    expect(parseCardText(AC70).entries.map((e) => [e.line, e.name, e.printing])).toEqual([
      [1, '', { setCode: 'OGN', collectorNumber: '169', text: 'OGN-169-p', suffixWord: 'p' }],
      [2, 'Fury Rune', { setCode: 'OGN', collectorNumber: '007a', text: 'OGN-007a-Foil', foil: true }],
      [3, 'Heart of the Tempest', { setCode: 'VEN', collectorNumber: '197', text: 'VEN-197-STAR', suffixWord: 'star' }],
      [4, 'Gust OGN-169-Promo', null],
      [5, '', { setCode: 'OGN', collectorNumber: '999', text: 'OGN-999-p', suffixWord: 'p' }],
    ]);
  });

  it('AC 70: promo → Gust with no printing and the promo warning; -Foil marks both copies foil, no issue; -STAR read as *; -Promo → UNKNOWN_CARD; unknown promo code-only → UNKNOWN_PRINTING error', () => {
    const r = resolve(AC70);
    expect(r.lines!.map((l) => [l.line, l.status, l.resolved?.cardKey ?? null, l.resolved?.printingId ?? null, l.quantity, l.issues])).toEqual([
      [1, 'resolved', 'gust', null, 1, [{ code: 'UNKNOWN_PRINTING', severity: 'warning' }]],
      [2, 'resolved', 'fury rune', 'OGN-007a/298', 2, []],
      [3, 'resolved', 'heart of the tempest', 'VEN-197*/166', 1, []],
      [4, 'error', null, null, 1, [{ code: 'UNKNOWN_CARD', severity: 'error' }]],
      [5, 'error', null, null, 1, [{ code: 'UNKNOWN_PRINTING', severity: 'error' }]],
    ]);
    expect(r.lines![3].printing).toBeNull();
    expect(r.notes).toEqual([
      { line: 1, code: 'UNKNOWN_PRINTING', message: "OGN-169-p is a promo the card data doesn't have, so it was added as Gust with no printing." },
    ]);
    expect(r.leftOut).toEqual([
      { line: 4, code: 'UNKNOWN_CARD', message: 'No card named "Gust OGN-169-Promo" in the card data.' },
      { line: 5, code: 'UNKNOWN_PRINTING', message: "OGN-999-p isn't in the card data. Add the card name or fix the code." },
    ]);
    expect(r.cards).toStrictEqual({
      gust: { quantity: 1, byPrinting: {}, marks: { u: { p: 1 } } },
      'fury rune': { quantity: 2, byPrinting: { 'OGN-007a/298': 2 }, marks: { 'OGN-007a/298': { f: 2 } } },
      'heart of the tempest': { quantity: 1, byPrinting: { 'VEN-197*/166': 1 } },
    });
  });

  it('IMP-064 (f): suffix words in any case (-P, -nexus, -WORLDS, -star, -FOIL); a promo word or -STAR then -Foil is a pair; other pairs, a third word or -Promo are not a code', () => {
    const hints = parseCardText('1 OGN-169-P\n1 OGN-169-nexus\n1 OGN-169-WORLDS\n1 VEN-197-star\n1 OGN-007a-FOIL').entries.map((e) => [e.printing?.suffixWord, e.printing?.foil]);
    expect(hints).toEqual([['p', undefined], ['nexus', undefined], ['worlds', undefined], ['star', undefined], [undefined, true]]);
    const pairs = parseCardText('1 Gust OGN-169-p-Foil\n1 OGN-169-Nexus-FOIL\n1 VEN-197-STAR-foil\n1 OGN-169-Worlds-Foil').entries.map((e) => e.printing);
    expect(pairs).toEqual([
      { setCode: 'OGN', collectorNumber: '169', text: 'OGN-169-p-Foil', suffixWord: 'p', foil: true },
      { setCode: 'OGN', collectorNumber: '169', text: 'OGN-169-Nexus-FOIL', suffixWord: 'nexus', foil: true },
      { setCode: 'VEN', collectorNumber: '197', text: 'VEN-197-STAR-foil', suffixWord: 'star', foil: true },
      { setCode: 'OGN', collectorNumber: '169', text: 'OGN-169-Worlds-Foil', suffixWord: 'worlds', foil: true },
    ]);
    for (const bad of ['1 Gust OGN-169-Foil-p', '1 Gust OGN-169-p-Nexus', '1 Gust OGN-169-Foil-Foil', '1 Gust OGN-169-p-Foil-Foil', '1 Gust OGN-169-Promo']) {
      expect(parseCardText(bad).entries[0].printing).toBeNull();
    }
  });

  it('IMP-067 (2): a hint S is tried as * when no printing of the number has S (OGN-299S style; VEN-197S → VEN-197*/166)', () => {
    const r = resolve('1 VEN-197S');
    expect(r.lines![0]).toMatchObject({ status: 'resolved', resolved: { cardKey: 'heart of the tempest', printingId: 'VEN-197*/166' }, issues: [] });
  });

  it('IMP-067 (1) with IMP-068 (c): a promo code beside a name that is no card lists both warnings and keeps no printing', () => {
    const r = resolve('1 Gsut OGN-169-p');
    expect(r.cards).toStrictEqual({ gust: { quantity: 1, byPrinting: {}, marks: { u: { p: 1 } } } });
    expect(r.notes.map((n) => n.code)).toEqual(['UNKNOWN_PRINTING', 'PRINTING_NAME_MISMATCH']);
  });

  it('IMP-067 (1) with IMP-068 (b): a promo code beside another card\'s name waits for a pick; the code\'s card is offered with no printing', () => {
    const r = resolve('1 Hextech Ray OGN-169-Worlds');
    expect(r.toPick).toHaveLength(1);
    expect(r.toPick[0].suggestions.map((s) => [s.cardKey, s.printingId])).toEqual([
      ['gust', null],
      ['hextech ray', null],
    ]);
  });

  it('IMP-069 (c): a set the card data lacks (KDA) is not-found: with a name the copies count on it with no printing; code-only it is the (b) error', () => {
    const r = resolve('1 Hextech Ray KDA-042\n1 KDA-042');
    expect(r.cards).toEqual({ 'hextech ray': { quantity: 1, byPrinting: {} } });
    expect(r.notes).toEqual([{ line: 1, code: 'UNKNOWN_PRINTING', message: "KDA-042 isn't in the card data, so the card name was used." }]);
    expect(r.leftOut).toEqual([{ line: 2, code: 'UNKNOWN_PRINTING', message: "KDA-042 isn't in the card data. Add the card name or fix the code." }]);
  });
});

describe('SPEC-003 0.27 AC 71: a Legend written as champion + title beside its code (IMP-068 (a) to (c); H-1162)', () => {
  it('AC 71: lines 1 and 2 resolve by the code with no issue; line 3 needs a pick; line 4 is the code\'s card with the "isn\'t a card name" warning', () => {
    const r = resolve(
      ['1 Kennen, Heart of the Tempest VEN-155', '1 Kennen Heart of the Tempest (VEN 197/166)', '1 Kennen, Storm of Shuriken VEN-155', '1 Kenen, Heart of the Tempest VEN-155'].join('\n'),
    );
    expect(r.lines!.map((l) => [l.line, l.status, l.resolved?.cardKey, l.resolved?.printingId, l.resolved?.method, l.issues.map((i) => i.code)])).toEqual([
      [1, 'resolved', 'heart of the tempest', 'VEN-155/166', 'printing', []],
      [2, 'resolved', 'heart of the tempest', 'VEN-197/166', 'printing', []],
      [3, 'needs-review', undefined, undefined, undefined, ['PRINTING_NAME_MISMATCH']],
      [4, 'resolved', 'heart of the tempest', 'VEN-155/166', 'printing', ['PRINTING_NAME_MISMATCH']],
    ]);
    expect(r.toPick.map((p) => [p.line, p.message])).toEqual([[3, 'VEN-155 is Kennen, Heart of the Tempest, but the line says Kennen, Storm of Shuriken. Pick one.']]);
    expect(r.toPick[0].suggestions.map((s) => [s.cardKey, s.similarity, s.confidence, s.preselected])).toEqual([
      ['heart of the tempest', 1, 'high', false],
      ['kennen storm of shuriken', 1, 'high', false],
    ]);
    expect(r.notes).toEqual([
      { line: 4, code: 'PRINTING_NAME_MISMATCH', message: `VEN-155 is Kennen, Heart of the Tempest; "Kenen, Heart of the Tempest" isn't a card name, so the code was used.` },
    ]);
  });

  it('IMP-068 (b) (0.27): a Legend alias beside another card\'s code is a mismatch naming the alias\'s card', () => {
    const r = resolve('1 Kennen, Heart of the Tempest VEN-113');
    expect(r.toPick.map((p) => p.message)).toEqual(['VEN-113 is Kennen, Storm of Shuriken, but the line says Kennen, Heart of the Tempest. Pick one.']);
    expect(r.toPick[0].suggestions.map((s) => s.cardKey)).toEqual(['kennen storm of shuriken', 'heart of the tempest']);
  });
});

describe('SPEC-003 0.27 AC 72: the hint names a live printing (IMP-062; H-1158)', () => {
  it('AC 72: "3 Lightning Rush VEN 156/166" resolves to Lightning Rush on VEN-156/166 ×3 with no issue', () => {
    const r = resolve('3 Lightning Rush VEN 156/166');
    expect(r.lines!.map((l) => [l.status, l.resolved?.cardKey, l.resolved?.printingId, l.quantity, l.issues])).toEqual([
      ['resolved', 'lightning rush', 'VEN-156/166', 3, []],
    ]);
    expect(r.cards).toEqual({ 'lightning rush': { quantity: 3, byPrinting: { 'VEN-156/166': 3 } } });
  });
});
