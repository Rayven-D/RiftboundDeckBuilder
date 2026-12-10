/**
 * SPEC-003 Collection Import on fixture F1 with the live ids (v0.20.1, H-944; H-946 (2)): ACs 29 to 35, 42 and 64.
 * F1 is cut from the committed live snapshot (`testing/fixture-f1.ts`). ACs 47 and 48 (TTS tokens, Piltover codes)
 * wait on the parser formats of H-047; AC 50 is BLOCKED on SPEC-001 CARD-044 (no SAMPLE marker in the live payload).
 */
import { deckOwnership } from '../../core/decks';
import type { CollectionCatalogView } from '../../core/decks/types';
import { exportCollectionCsv } from '../collection/export-csv';
import type { StoredCollection, StoredTags } from '../storage/records';
import { addToCollection, applyPicks, printingLookup, replaceCollection, resolveCollectionImport } from './collection-commit';
import { parseCardText, readImportFile } from './parse-card-list';
import { F1_EXTRA, fixtureF1 } from './testing/fixture-f1';

const AT = '2026-12-10T12:00:00.000Z';
const NO_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
const NO_CODES = { schemaVersion: 1 as const, updatedAt: '', codes: {} };

const resolve = (text: string, catalog: CollectionCatalogView = fixtureF1()) =>
  resolveCollectionImport(parseCardText(text), catalog);

async function upload(name: string, content: string) {
  const file = await readImportFile(new File([content], name, { type: 'text/csv' }));
  return { text: file.text, result: parseCardText(file.text, { upload: file.upload }) };
}

describe('SPEC-003 fixture F1 on live ids (v0.20.1, H-944)', () => {
  it('F1 holds the live printings the spec names, with their live variant kinds and set order', () => {
    const f1 = fixtureF1();
    expect(f1.cards['fury rune'].printingIds).toEqual(['OGN-007/298', 'OGN-007a/298']);
    expect(f1.cards['heart of the tempest']).toMatchObject({ name: 'Heart of the Tempest', championTag: 'kennen', defaultPrintingId: 'VEN-155/166' });
    expect(['VEN-197/166', 'VEN-197*/166'].map((id) => f1.printings[id].variant.kind)).toEqual(['overnumbered', 'overnumbered']);
    expect(f1.cards['lightning rush'].printingIds).toEqual(['VEN-156/166']);
    expect(f1.sets.find((s) => s.code === 'OGN')?.setOrder).toBe(0);
    expect(f1.sets.find((s) => s.code === 'VEN')?.setOrder).toBe(5);
    expect(Object.values(f1.printings).some((p) => p.setCode === 'OGN' && p.collectorNumber.startsWith('999'))).toBe(false);
  });
});

describe('SPEC-003 ACs 29 to 35 on F1 (IMP-064 to IMP-070, IMP-055)', () => {
  it('AC 29 / IMP-067: "1 Ion Arc 2" reads as name Ion + code ARC 2, but the exact-name guard resolves the card Ion Arc 2 by name', () => {
    const r = resolve('1 Ion Arc 2');
    expect(r.cards).toEqual({ 'ion arc 2': { quantity: 1, byPrinting: {} } });
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
  });

  it('AC 30 / IMP-066 / IMP-067 / IMP-048: 3 Fury Rune OGN 007/298 resolves by code to OGN-007/298 ×3, no issue', () => {
    const r = resolve('3 Fury Rune OGN 007/298');
    expect(r.cards).toEqual({ 'fury rune': { quantity: 3, byPrinting: { 'OGN-007/298': 3 } } });
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
    expect(printingLookup(fixtureF1())('OGN', '007/298')).toEqual({ status: 'found', cardKey: 'fury rune', printingId: 'OGN-007/298' });
  });

  it('AC 30 / IMP-066: the code-only line "3 OGN 007/298" is a valid line before the catalog, and resolves to Fury Rune after it', () => {
    const parsed = parseCardText('3 OGN 007/298');
    expect(parsed.issues).toEqual([]);
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0]).toMatchObject({ quantity: 3, name: '' });
    expect(parsed.entries[0].printing?.text).toBe('OGN 007/298');
    expect(parsed.summary.totalCopies).toBe(3);
    const r = resolveCollectionImport(parsed, fixtureF1());
    expect(r.cards).toEqual({ 'fury rune': { quantity: 3, byPrinting: { 'OGN-007/298': 3 } } });
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
  });

  it('AC 31 / IMP-068 (b): 3 Hextech Ray OGN 007/298 waits for a pick; Fury Rune keeps the printing, Hextech Ray does not', () => {
    const r = resolve('3 Hextech Ray OGN 007/298');
    expect(r.cards).toEqual({});
    expect(r.toPick[0]).toEqual(
      expect.objectContaining({
        line: 1,
        code: 'PRINTING_NAME_MISMATCH',
        message: 'OGN 007/298 is Fury Rune, but the line says Hextech Ray. Pick one.',
      }),
    );
    expect(r.toPick[0].suggestions.map((s) => [s.displayName, s.preselected])).toEqual([
      ['Fury Rune', false],
      ['Hextech Ray', false],
    ]);
    expect(applyPicks(r, new Map([[0, 'fury rune']])).cards).toEqual({ 'fury rune': { quantity: 3, byPrinting: { 'OGN-007/298': 3 } } });
    expect(applyPicks(r, new Map([[0, 'hextech ray']])).cards).toEqual({ 'hextech ray': { quantity: 3, byPrinting: {} } });
  });

  it('AC 31 / IMP-068 (c): 3 Fury Rnue OGN 007/298 resolves to Fury Rune by code with the spec warning', () => {
    const r = resolve('3 Fury Rnue OGN 007/298');
    expect(r.cards).toEqual({ 'fury rune': { quantity: 3, byPrinting: { 'OGN-007/298': 3 } } });
    expect(r.toPick).toEqual([]);
    expect(r.notes).toEqual([{ line: 1, message: `OGN 007/298 is Fury Rune; "Fury Rnue" isn't a card name, so the code was used.` }]);
  });

  it('AC 32 / IMP-069 / IMP-067: unknown OGN 999 uses the name (line 1) or leaves a code-only line out (line 2); OGN-007z uses the base printing with a note (line 3)', () => {
    const r = resolve('3 Fury Rune OGN 999\n2 OGN 999\n1 OGN-007z Fury Rune');
    expect(r.cards).toEqual({ 'fury rune': { quantity: 4, byPrinting: { 'OGN-007/298': 1 } } });
    expect(r.notes).toEqual([
      { line: 1, message: "OGN 999 isn't in the card data, so the card name was used." },
      { line: 3, message: "OGN-007z isn't in the card data, so the base printing was used." },
    ]);
    expect(r.leftOut).toEqual([{ line: 2, message: "OGN 999 isn't in the card data. Add the card name or fix the code." }]);
    expect(r.toPick).toEqual([]);
  });

  it('AC 33 / IMP-047 / IMP-048 / IMP-070: Fury Rune printings are kept, 1 copy unassigned, 4 owned by name; VEN-197/166 counts and is overnumbered by its catalog kind', () => {
    const r = resolve('2 Fury Rune OGN 007\n1 Fury Rune OGN 007a\n1 Fury Rune\n1 Kennen, Heart of the Tempest (VEN 197/166)');
    expect([r.leftOut, r.toPick]).toEqual([[], []]);
    const written = addToCollection(null, r, AT);
    expect(written.cards['fury rune']).toEqual({ quantity: 4, byPrinting: { 'OGN-007/298': 2, 'OGN-007a/298': 1 } });
    expect(written.cards['heart of the tempest']).toEqual({ quantity: 1, byPrinting: { 'VEN-197/166': 1 } });
    expect(fixtureF1().printings['VEN-197/166'].variant.kind).toBe('overnumbered');
    const input = { collection: written, tags: NO_TAGS, printingCodes: NO_CODES, catalog: fixtureF1() };
    expect(deckOwnership(input, 'fury rune').owned).toBe(4);
  });

  it(`IMP-068 (c) as written while H-944a is open: "Kennen, Heart of the Tempest (VEN 197/166)" counts on VEN-197/166 with the "isn't a card name" warning`, () => {
    const r = resolve('1 Kennen, Heart of the Tempest (VEN 197/166)');
    expect(r.cards).toEqual({ 'heart of the tempest': { quantity: 1, byPrinting: { 'VEN-197/166': 1 } } });
    expect(r.notes).toEqual([
      { line: 1, message: `VEN 197/166 is Heart of the Tempest; "Kennen, Heart of the Tempest" isn't a card name, so the code was used.` },
    ]);
  });

  // AC 33 also says the Legend line gets no PRINTING_NAME_MISMATCH "under the Open question H-944a default", but
  // H-944a says that IMP-068 change waits for RJ ("until then the rules stay as written"). Board row H-1118.
  it.todo('AC 33 / H-944a: the Legend line resolves with no PRINTING_NAME_MISMATCH once RJ accepts the H-944a default');

  it('AC 34 / IMP-040 / IMP-044 / IMP-065 / IMP-030: CSV rows with codes; separate set and number cells stay in the name, which matches no F1 card', async () => {
    const { text, result } = await upload('owned.csv', 'Qty,Name\n3,Fury Rune,OGN 007/298\nFury Rune x2\n1,Fury Rune,OGN,007a\n');
    expect(text).toBe('3 Fury Rune, OGN 007/298\nFury Rune x2\n1 Fury Rune, OGN, 007a');
    expect(result.issues).toEqual([]);
    expect(result.entries.map((e) => [e.quantity, e.name, e.printing?.text ?? null])).toEqual([
      [3, 'Fury Rune', 'OGN 007/298'],
      [2, 'Fury Rune', null],
      [1, 'Fury Rune, OGN, 007a', null],
    ]);
    const r = resolveCollectionImport(result, fixtureF1());
    expect(r.cards).toEqual({ 'fury rune': { quantity: 5, byPrinting: { 'OGN-007/298': 3 } } });
    expect(r.toPick).toEqual([]);
    expect(r.leftOut).toEqual([{ line: 3, message: 'No card named "Fury Rune, OGN, 007a" in the card data.' }]);
  });

  describe('AC 35 / IMP-055: the CSV export round-trips on F1', () => {
    const stored: StoredCollection = {
      schemaVersion: 1,
      updatedAt: '',
      catalogVersion: 'x',
      cards: {
        'fury rune': { quantity: 6, byPrinting: { 'OGN-007/298': 2, 'OGN-007a/298': 1, p_fr_old: 1 } },
        'heart of the tempest': { quantity: 1, byPrinting: { 'VEN-197/166': 1 } },
        gust: { quantity: 1200, byPrinting: {} },
      },
    };
    const tags: StoredTags = {
      schemaVersion: 3,
      updatedAt: '',
      tags: [{ id: 't1', label: 'Trade binder', key: 'trade binder', colour: null, excludeFromDecks: false, createdAt: '' }],
      assignments: { 'OGN-007/298': ['t1'] },
    };
    const input = {
      catalog: fixtureF1(),
      tags,
      printingCodes: {
        schemaVersion: 1 as const,
        updatedAt: '',
        codes: { p_fr_old: { code: 'OGN-998', cardKey: 'fury rune', lastSeenCatalogVersion: 'old' } },
      },
      collection: stored,
    };
    const ROWS = [
      'Quantity,Card Name',
      '2,Fury Rune OGN 007/298',
      '3,Fury Rune',
      '1,Fury Rune OGN 007a/298',
      '999,Gust',
      '201,Gust',
      '1,Heart of the Tempest VEN 197/166',
    ];

    it('AC 35: the file holds exactly the AC rows in printingSortKey order, with no Tags column', () => {
      const out = exportCollectionCsv(input);
      expect(out.csv).toBe([...ROWS, ''].join('\r\n'));
      expect(out.csv).not.toContain('Trade binder');
      // Rule 7: the missing-printing copy (p_fr_old) is in the name-only row and counted in the notice.
      expect(out.notices).toEqual(['1 copy was saved without its printing.']);
    });

    it('AC 35: uploaded unedited and committed with Replace, every line resolves with no issue and the collection is the same', async () => {
      const out = exportCollectionCsv(input);
      const { text, result } = await upload('owned.csv', out.csv);
      expect(text.split('\n')).toEqual([
        '2 Fury Rune OGN 007/298',
        '3 Fury Rune',
        '1 Fury Rune OGN 007a/298',
        '999 Gust',
        '201 Gust',
        '1 Heart of the Tempest VEN 197/166',
      ]);
      expect(result.issues).toEqual([]);
      expect(result.entries.map((e) => e.printing?.text ?? null)).toEqual(['OGN 007/298', null, 'OGN 007a/298', null, null, 'VEN 197/166']);
      const r = resolveCollectionImport(result, fixtureF1());
      expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
      expect(replaceCollection(r, AT).cards).toEqual({
        'fury rune': { quantity: 6, byPrinting: { 'OGN-007/298': 2, 'OGN-007a/298': 1 } },
        'heart of the tempest': { quantity: 1, byPrinting: { 'VEN-197/166': 1 } },
        gust: { quantity: 1200, byPrinting: {} },
      });
    });
  });
});

describe('SPEC-003 AC 42 on F1: runes are imported and exported like any card (IMP-047, IMP-049, IMP-055, IMP-071)', () => {
  it('AC 42: Rune Pool / Runes lines merge to Chaos Rune ×11 and Order Rune ×3; Add, export name-only, Replace keeps both', async () => {
    const r = resolve('Rune Pool:\n9 Chaos Rune\nRunes\n3 Order Rune\n2 Chaos Rune');
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
    expect(r.copies).toBe(14);
    const written = addToCollection(null, r, AT);
    expect(written.cards).toEqual({ 'chaos rune': { quantity: 11, byPrinting: {} }, 'order rune': { quantity: 3, byPrinting: {} } });
    const input = { collection: written, tags: NO_TAGS, printingCodes: NO_CODES, catalog: fixtureF1() };
    expect(deckOwnership(input, 'chaos rune').ownedForDecks).toBe(11);
    const out = exportCollectionCsv(input);
    expect(out.csv.split('\r\n')).toEqual(expect.arrayContaining(['11,Chaos Rune', '3,Order Rune']));
    const back = await upload('owned.csv', out.csv);
    expect(replaceCollection(resolveCollectionImport(back.result, fixtureF1()), AT).cards).toEqual(written.cards);
  });
});

describe('SPEC-003 AC 64: prefixed printing codes round-trip (IMP-064 (e), IMP-055 rule 4; v0.23, H-947)', () => {
  const catalog = () => fixtureF1(F1_EXTRA);

  it('AC 64 / IMP-064 (e): "2 Calm Rune RAD R02a" resolves by lookupPrinting("RAD", "R02a") to RAD-R02a, no issue', () => {
    const parsed = parseCardText('2 Calm Rune RAD R02a');
    expect(parsed.issues).toEqual([]);
    expect(parsed.entries[0]).toMatchObject({ quantity: 2, name: 'Calm Rune' });
    expect(parsed.entries[0].printing).toMatchObject({ text: 'RAD R02a', setCode: 'RAD', collectorNumber: 'R02a' });
    expect(printingLookup(catalog())('RAD', 'R02a')).toEqual({ status: 'found', cardKey: 'calm rune', printingId: 'RAD-R02a' });
    const r = resolveCollectionImport(parsed, catalog());
    expect(r.cards).toEqual({ 'calm rune': { quantity: 2, byPrinting: { 'RAD-R02a': 2 } } });
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
  });

  it('AC 64 / IMP-064 (e): "1 Mech SFD T01" resolves to the token printing SFD-T01; SFD-T01 and RAD R02a parse as codes too', () => {
    const r = resolve('1 Mech SFD T01', catalog());
    expect(r.cards).toEqual({ mech: { quantity: 1, byPrinting: { 'SFD-T01': 1 } } });
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
    const parsed = parseCardText('1 SFD-T01\n1 RAD R02a Calm Rune');
    expect(parsed.issues).toEqual([]);
    expect(parsed.entries.map((e) => [e.name, e.printing?.setCode, e.printing?.collectorNumber])).toEqual([
      ['', 'SFD', 'T01'],
      ['Calm Rune', 'RAD', 'R02a'],
    ]);
  });

  it('AC 64 / IMP-055 rule 4: 2 copies of RAD-R02a export as "2,Calm Rune RAD R02a" and a Replace import gives the same byPrinting, with no notice', async () => {
    const collection: StoredCollection = {
      schemaVersion: 1,
      updatedAt: '',
      catalogVersion: 'x',
      cards: { 'calm rune': { quantity: 2, byPrinting: { 'RAD-R02a': 2 } }, mech: { quantity: 1, byPrinting: { 'SFD-T01': 1 } } },
    };
    const out = exportCollectionCsv({ collection, tags: NO_TAGS, printingCodes: NO_CODES, catalog: catalog() });
    expect(out.csv).toBe(['Quantity,Card Name', '2,Calm Rune RAD R02a', '1,Mech SFD T01', ''].join('\r\n'));
    expect(out.notices).toEqual([]);
    expect(out.notices.join(' ')).not.toContain('saved without their printing');
    const back = await upload('owned.csv', out.csv);
    expect(back.result.issues).toEqual([]);
    const r = resolveCollectionImport(back.result, catalog());
    expect([r.notes, r.leftOut, r.toPick]).toEqual([[], [], []]);
    expect(replaceCollection(r, AT).cards).toEqual(collection.cards);
  });
});
