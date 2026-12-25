/**
 * SPEC-003 0.41 IMP-055, IMP-064, IMP-069 (c), AC 83 (H-1769 part B): special-set codes in an import and in the
 * Collection export. Invented stand-in list on the committed card data.
 */
import type { CollectionCatalogView } from '../../core/decks/types';
import { exportCollectionCsv } from '../collection/export-csv';
import { withStandIns } from '../cards/stand-ins';
import { JARVAN, JARVAN_ID, REAL, listDoc } from '../cards/testing/stand-in-fixtures';
import { NO_TAGS } from '../deck-detail/copies-fixtures';
import { replaceCollection, resolveCollectionImport } from './collection-commit';
import { parseCardText, readImportFile } from './parse-card-list';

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

describe('SPEC-003 AC 83: export and re-import (H-1769)', () => {
  const owned: Record<string, Record<string, number>> = {
    'ambessa the wolf': { 'T1A-001/005': 2 },
    gust: { 'T1S-001/005': 1 },
    'ninetailed fox': { 'KDA-001*/005': 1 },
    [JARVAN]: { [JARVAN_ID]: 1 },
  };
  const cards = Object.fromEntries(Object.entries(owned).map(([k, byPrinting]) => [k, { quantity: Object.values(byPrinting).reduce((a, b) => a + b, 0), byPrinting }]));
  const out = (catalog: CollectionCatalogView) =>
    exportCollectionCsv({ collection: { schemaVersion: 1, updatedAt: '', catalogVersion: '', cards }, tags: NO_TAGS, printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} }, catalog });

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
});
