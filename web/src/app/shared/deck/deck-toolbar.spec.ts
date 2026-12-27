/** SPEC-005 OWN-105, SPEC-018 FRND-058 (d) (H-1881): `app-deck-toolbar` on its own. On the pages: decks-list.spec.ts and pages/friend/friend-queries.spec.ts. */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { DECK_SORTS, DEFAULT_DECK_QUERY, type DeckListQuery } from './deck-list';
import { DeckToolbar } from './deck-toolbar';

function render(inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({ imports: [DeckToolbar], providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }] });
  const f = TestBed.createComponent(DeckToolbar);
  const changes: DeckListQuery[] = [];
  const all: Record<string, unknown> = {
    query: DEFAULT_DECK_QUERY,
    entries: [],
    formatName: 'Standard',
    change: (q: DeckListQuery) => {
      changes.push(q);
      f.componentRef.setInput('query', q);
      return Promise.resolve(false);
    },
    ...inputs,
  };
  for (const [k, v] of Object.entries(all)) f.componentRef.setInput(k, v);
  document.body.appendChild(f.nativeElement);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  return { f, el, changes, box: el.querySelector<HTMLInputElement>('.search input')! };
}

const type = (box: HTMLInputElement, value: string) => {
  box.value = value;
  box.dispatchEvent(new Event('input'));
};

describe('DeckToolbar', () => {
  // Only what the 150 ms wait uses: faking setInterval would stop jsdom's frame timer for later files (H-1014).
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => {
    vi.useRealTimers();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('OWN-105 (a) (H-1881): typing reaches the page once, 150 ms after the last key', () => {
    const { box, changes } = render();
    type(box, 'ji');
    vi.advanceTimersByTime(100);
    type(box, 'jinx');
    vi.advanceTimersByTime(149);
    expect(changes).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(changes).toEqual([{ ...DEFAULT_DECK_QUERY, text: 'jinx' }]);
  });

  it('OWN-105 (a) (H-1881): a filter pressed before the 150 ms are over takes the typed text along, and nothing follows', () => {
    const { el, box, changes } = render();
    type(box, 'jinx');
    el.querySelectorAll<HTMLButtonElement>('.own-chip')[1].click();
    vi.advanceTimersByTime(500);
    expect(changes).toEqual([{ ...DEFAULT_DECK_QUERY, text: 'jinx', own: 'ready' }]);
  });

  it('OWN-105 (c): a filter chip removes its filter; Clear filters clears the filters and the search', () => {
    const { f, el, changes } = render({ query: { ...DEFAULT_DECK_QUERY, text: 'a', own: 'ready', lock: 'locked', sort: 'name' } });
    el.querySelectorAll<HTMLButtonElement>('.filter-chip')[0].click();
    expect(changes.at(-1)).toEqual({ ...DEFAULT_DECK_QUERY, text: 'a', lock: 'locked', sort: 'name' });
    f.detectChanges();
    el.querySelector<HTMLButtonElement>('.active-filters .text-button')!.click();
    expect(changes.at(-1)).toEqual({ ...DEFAULT_DECK_QUERY, sort: 'name' });
  });

  it('FRND-058 (d): with no source the Filters menu has Legality only; by default it has both', () => {
    const groups = () => Array.from(document.querySelectorAll('.cdk-overlay-container [role="group"]')).map((g) => g.getAttribute('aria-labelledby'));
    const a = render({ showSource: false });
    a.el.querySelector<HTMLButtonElement>('.menu-control')!.click();
    a.f.detectChanges();
    expect(groups()).toEqual(['deck-filters-legality']);
    TestBed.resetTestingModule();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    const b = render({ sorts: DECK_SORTS });
    b.el.querySelector<HTMLButtonElement>('.menu-control')!.click();
    b.f.detectChanges();
    expect(groups()).toEqual(['deck-filters-legality', 'deck-filters-source']);
  });
});
