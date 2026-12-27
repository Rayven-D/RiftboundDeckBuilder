/**
 * SPEC-007 0.49 COLL-144 (e) (H-1765): a second press made before the first one's save ends is never lost, on the rendered
 * page with the app's own stores. Before H-1765 the dialog sent the second change for the tile it was pressed on; when the
 * first change had taken that tile's last copy, the page found no such tile and returned without a word. This file uses
 * nothing H-1765 added, so it also runs on the code before it, where both tests fail.
 */
import { clearOverlays, markPage, P } from './testing/mark-page';

afterEach(clearOverlays);

describe('CollectionPage: no press is lost (H-1765, COLL-144 (e))', () => {
  it('COLL-144 (e): one unmarked copy, Foil + then − at once: + empties the tile the − was pressed on, and the − still applies: 0 foil', async () => {
    const t = await markPage({ card: { quantity: 1, byPrinting: { [P]: 1 } } });
    await t.open(`p:${P}`);
    t.press('foil', 1);
    t.press('foil', -1);
    await t.settle();
    expect(await t.marks()).toBeUndefined();
    expect(t.reads('foil')).toBe('0 of 1');
    expect(t.heading()).not.toContain('Foil');
    expect(t.tiles()).toEqual([`p:${P}`]);
  });

  it('COLL-144 (e): three unmarked copies, 3 typed and − pressed at once: 2 foil', async () => {
    const t = await markPage({ card: { quantity: 3, byPrinting: { [P]: 3 } } });
    await t.open(`p:${P}`);
    t.type('foil', '3');
    t.press('foil', -1);
    await t.settle();
    expect(await t.marks()).toEqual({ [P]: { f: 2 } });
    expect(t.reads('foil')).toBe('2 of 3');
  });
});
