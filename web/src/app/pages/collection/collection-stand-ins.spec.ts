/**
 * SPEC-007 0.50 COLL-135 (m), COLL-140, COLL-143, ACs 107 and 108, SPEC-001 CARD-086 (H-1764, H-1769 part B): stand-ins on
 * the rendered Collection page, with prices off. Invented stand-in list on the committed card data.
 */
import { withStandIns } from '../../shared/cards/stand-ins';
import { REAL, listDoc } from '../../shared/cards/testing/stand-in-fixtures';
import type { CollectionCard } from '../../shared/storage/records';
import { P, clearOverlays, markPage } from './testing/mark-page';

const VIEW = withStandIns(REAL, listDoc()).view;
const LABEL = 'Stand-in picture. This printing may look different.';
const [SGN, T1S, KDA, FIELD, B, C] = ['SGN-001/003', 'T1S-001/005', 'KDA-001*/005', 'OGN-276a/298', 'OGN-007b/298', 'UNL-R01c'];

/** The page with one Ion Arc and these copies: printing id to its count and marks. */
async function open(copies: Record<string, { n: number; marks?: { f?: number; p?: number; fp?: number } }>) {
  const cards: Record<string, CollectionCard> = {};
  const catalog: { cards: typeof VIEW.cards; printings: typeof VIEW.printings } = { cards: {}, printings: {} };
  for (const [id, { n, marks }] of Object.entries(copies)) {
    const { cardKey } = VIEW.printings[id];
    const c = (cards[cardKey] ??= { quantity: 0, byPrinting: {} });
    c.quantity += n;
    c.byPrinting[id] = n;
    if (marks) (c.marks ??= {})[id] = marks;
    catalog.cards[cardKey] = VIEW.cards[cardKey];
    for (const x of VIEW.cards[cardKey].printingIds) catalog.printings[x] = VIEW.printings[x];
  }
  const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 } }, cards, catalog, signedIn: { showPrices: false } });
  const tile = (id: string) => t.page().querySelector<HTMLElement>(`[data-entry="${id}"]`)!;
  return { ...t, tile, chip: (id: string) => tile(id).querySelector('.ribbon')?.textContent?.trim() ?? null };
}

afterEach(() => {
  clearOverlays();
  vi.restoreAllMocks();
});

describe('CollectionPage: special-set stand-ins (H-1769, AC 107)', () => {
  it('COLL-135 (m), COLL-140 / AC 107: the tiles read SGN, T1S, T1S, KDA in that order; names hold the set; no dialog has a Foil or Promo row', async () => {
    const t = await open({ [KDA]: { n: 1 }, [T1S]: { n: 2, marks: { f: 1 } }, [SGN]: { n: 1 } });
    const ids = [`p:${SGN}`, `p:${T1S}`, `p:${T1S}~f`, `p:${KDA}`];
    expect(t.tiles().filter((id) => id !== `p:${P}`)).toEqual(ids); // Ion Arc is in no known set here, so it is last
    expect(ids.map(t.chip)).toEqual(['SGN', 'T1S', 'T1S', 'KDA']);
    expect(t.tile(`p:${SGN}`).getAttribute('aria-label')).toContain('Secret Garden');
    expect(t.tile(`p:${T1S}~f`).getAttribute('aria-label')).toContain('T1 Signature Edition, foil');
    expect(t.tile(`p:${T1S}`).getAttribute('aria-label')).not.toContain('foil');
    for (const id of ids) {
      await t.open(id);
      expect([t.reads('foil'), t.reads('promo')], id).toEqual([null, null]);
      expect(t.heading().includes('Foil'), id).toBe(id.endsWith('~f'));
      expect(t.heading(), id).toContain('1 copy');
      expect(t.q('.stand-in-note')!.textContent, id).toContain(LABEL);
      await t.close();
    }
  });

  it('COLL-135 (m), COLL-143 (b) / AC 107: a promo-marked copy keeps the chip SGN and has the Promo row "1 of 1", no Foil row', async () => {
    const t = await open({ [SGN]: { n: 1, marks: { p: 1 } } });
    expect(t.chip(`p:${SGN}~p`)).toBe('SGN');
    await t.open(`p:${SGN}~p`);
    expect(t.heading()).toContain('SGN-001/003 Secret Garden Promo');
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, '1 of 1']);
  });

  it('COLL-135 (m), COLL-143 (b): a copy marked both foil and promo keeps the chip T1S, reads "Promo foil" and has only the Promo row', async () => {
    const t = await open({ [T1S]: { n: 1, marks: { fp: 1 } } });
    expect(t.chip(`p:${T1S}~fp`)).toBe('T1S');
    await t.open(`p:${T1S}~fp`);
    expect(t.heading()).toContain('T1 Signature Edition Promo foil');
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, '1 of 1']);
  });
});

describe('CollectionPage: promo stand-ins (H-1769, AC 108)', () => {
  it('COLL-135 (m) (7), CARD-086 / AC 108: an unmarked promo battlefield: chip PROMO, the label, no Foil or Promo row', async () => {
    const t = await open({ [FIELD]: { n: 1 } });
    expect(t.chip(`p:${FIELD}`)).toBe('PROMO');
    expect(t.tile(`p:${FIELD}`).querySelector('img')!.getAttribute('src')).toBe(REAL.printings['OGN-276/298'].art.thumbnailUrl);
    await t.open(`p:${FIELD}`);
    expect(t.q('.stand-in-note')!.textContent).toContain(LABEL);
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, null]);
  });

  it('COLL-143 (b) / AC 108: with a copy marked promo the Promo row shows "1 of 1"', async () => {
    const t = await open({ [FIELD]: { n: 1, marks: { p: 1 } } });
    await t.open(`p:${FIELD}~p`);
    expect([t.reads('foil'), t.reads('promo')]).toEqual([null, '1 of 1']);
  });

  it('COLL-140 (2) / AC 108: prices off: no Foil row for suffix B, one for suffix C; a Riot printing has no stand-in label', async () => {
    const t = await open({ [B]: { n: 1 }, [C]: { n: 1 } });
    await t.open(`p:${B}`);
    expect(t.reads('foil')).toBeNull();
    await t.close();
    await t.open(`p:${C}`);
    expect(t.reads('foil')).toBe('0 of 1');
    await t.close();
    await t.open(`p:${P}`);
    expect(t.q('.stand-in-note')).toBeNull();
  });
});
