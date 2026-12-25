/** The Collection tile's Select mode additions for Your Displayed Cards (SPEC-018 FRND-079 (d), FRND-080 (d); H-1892), and that a use without them is unchanged. */
import { TestBed } from '@angular/core/testing';
import { catalogOf, fixtureCard, ownAll } from '../search/search-fixtures';
import { CollectionTile } from './collection-tile';
import { buildCollectionView } from './collection-view';

const GUST = fixtureCard('Gust', {}, [{ set: 'OGN', number: '020' }]);
const TILE = buildCollectionView({
  ownership: {
    collection: ownAll([{ card: GUST, copies: [1] }]),
    tags: { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} },
    printingCodes: { schemaVersion: 1, updatedAt: '', codes: {} },
    catalog: catalogOf([GUST]),
  },
  decks: [],
  locks: [],
  banData: null,
  today: '2026-12-25',
}).tiles[0];

function render(inputs: Record<string, unknown> = {}) {
  const f = TestBed.createComponent(CollectionTile);
  for (const [k, v] of Object.entries({ tile: TILE, band: null, ...inputs })) f.componentRef.setInput(k, v);
  let opened = 0;
  f.componentInstance.open.subscribe(() => opened++);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  return { el, button: el.querySelector<HTMLButtonElement>('button.tile')!, opened: () => opened };
}
const marks = (el: HTMLElement) => ({ hidden: !!el.querySelector('.hidden-dot'), check: !!el.querySelector('.check') });

describe('Collection tile: disabled and describedBy (H-1892)', () => {
  it('a use without them is unchanged: no aria-disabled or aria-describedby; hidden shows its mark, in Select mode the check (COLL-118 (b))', () => {
    for (const selecting of [false, true]) {
      const { el, button } = render({ selecting, hiddenFromFriends: true });
      expect(button.hasAttribute('aria-disabled')).toBe(false);
      expect(button.hasAttribute('aria-describedby')).toBe(false);
      expect(button.classList).not.toContain('tile--disabled');
      expect(marks(el)).toEqual({ hidden: !selecting, check: selecting });
    }
    expect(render({ selecting: true, hiddenFromFriends: true }).button.getAttribute('aria-label')).toBe('Select Gust, OGN-020');
  });

  it('FRND-079 (d) disabled and hidden in Select mode: the hidden mark instead of the check, said in the name; a press still reaches the host', () => {
    const { el, button, opened } = render({ selecting: true, disabled: true, hiddenFromFriends: true });
    expect(marks(el)).toEqual({ hidden: true, check: false });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Select Gust, OGN-020, hidden from friends');
    button.click();
    expect(opened()).toBe(1);
  });

  it('FRND-080 (d) disabled only: aria-disabled, the check stays, and describedBy points at the reason', () => {
    const { el, button } = render({ selecting: true, disabled: true, describedBy: 'why' });
    expect(marks(el)).toEqual({ hidden: false, check: true });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.getAttribute('aria-describedby')).toBe('why');
    expect(button.getAttribute('aria-label')).toBe('Select Gust, OGN-020');
  });

  it('disabled does nothing outside Select mode', () => {
    const { button } = render({ disabled: true });
    expect(button.hasAttribute('aria-disabled')).toBe(false);
    expect(button.classList).not.toContain('tile--disabled');
  });
});
