/**
 * H-864 SPEC-019 TRADE-011 / TRADE-012 pickers as the SPEC-014 search in add mode (brief H-830 §7.2): the name field and
 * the Domain / Type / Set filters (host `trade`), the per-printing results with their counts and locked-deck reasons,
 * and Add keeping the picker open. Ari = uA, Bea = uB (the spec's example data); the harness's `tradeCatalog` gives the
 * cards invented attribute values (SEARCH-007): Ion Arc Fury unit OGN, Lone Card Calm spell LON, Storm Caller Mind unit
 * SGP, Lightning Rush Fury spell OGN.
 */
import { clearOverlay, openTrade, overlay, root, settle, tradeCatalog, txt, type TradeTest } from './testing/trade-harness';
import { emptyFilters } from '../../shared/search/card-search';
import { NOT_FILTERS, noMatchState, pressNoMatch, searchBarIn } from '../../shared/search/testing/no-match';

const columns = (t: TradeTest) => Array.from(root(t.h).querySelectorAll<HTMLElement>('.column'));
const picker = () => overlay()!.querySelector<HTMLElement>('app-trade-picker')!;
const results = () => Array.from(picker().querySelectorAll<HTMLElement>('.result'));
const resultNames = () => results().map((r) => txt(r.querySelector('.name')));
const groupButtons = () => Array.from(picker().querySelectorAll<HTMLElement>('.filter-button')).map((b) => txt(b));
const countLine = () => txt(picker().querySelector('#trade-pick-count'));

async function openPicker(t: TradeTest, col: 0 | 1): Promise<void> {
  (columns(t)[col].querySelector('.add-cards') as HTMLElement).click();
  await settle(t.h);
}

/** Opens a filter group's menu and ticks the option labelled `label` (the menu stays open, brief A3). */
async function tick(t: TradeTest, group: string, label: string): Promise<void> {
  picker().querySelector<HTMLElement>(`.filter-button[data-group="${group}"]`)!.click();
  await settle(t.h);
  const row = Array.from(overlay()!.querySelectorAll<HTMLElement>('.search-menu .menu-row')).find((r) => txt(r.querySelector('.row-label')) === label);
  if (!row) throw new Error(`no option ${label}`);
  row.click();
  await settle(t.h);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  await settle(t.h);
}

/** Types into the name field and waits out its 150 ms debounce. */
async function type(t: TradeTest, text: string): Promise<void> {
  const field = picker().querySelector<HTMLInputElement>('input[type="search"]')!;
  field.value = text;
  field.dispatchEvent(new Event('input'));
  await new Promise((r) => setTimeout(r, 200));
  await settle(t.h);
}

/** Closes the picker (a test that leaves it open would have its buttons outlive the test's injector). */
async function close(t: TradeTest): Promise<void> {
  picker().querySelector<HTMLElement>('.close-button')!.click();
  await settle(t.h);
}

beforeEach(() => clearOverlay());

describe('SPEC-019 the trade pickers as the SPEC-014 search (H-864)', () => {
  it('TRADE-011 / TRADE-012 / SEARCH-001 / SEARCH-034 / SEARCH-010 AC 18 both pickers are the card search in add mode: "Search" and the Domain, Type and Set filters, no Owned group', async () => {
    const t = await openTrade('/friends/trades/new?with=uB', { catalog: tradeCatalog() });
    await openPicker(t, 0);
    expect(txt(picker().querySelector('h2'))).toBe('Add your cards');
    expect(picker().querySelector('app-card-search input[type="search"]')!.getAttribute('aria-label')).toBe('Search');
    expect(groupButtons()).toEqual(['Domain', 'Type', 'Set', 'More']);
    expect(picker().querySelector('[data-group="owned"]')).toBeNull();
    expect(countLine()).toBe('2 cards');
    expect(resultNames()).toEqual(['Ion Arc', 'Lone Card']);
    picker().querySelector<HTMLElement>('.filter-button[data-group="more"]')!.click();
    await settle(t.h);
    expect(txt(overlay()!.querySelector('.search-menu'))).not.toContain('Owned');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle(t.h);
    await close(t);
    await openPicker(t, 1);
    expect(txt(picker().querySelector('h2'))).toBe("Add Bea's cards");
    expect(groupButtons()).toEqual(['Domain', 'Type', 'Set', 'More']);
    expect(resultNames()).toEqual(['Lightning Rush', 'Storm Caller']);
    await close(t);
  });

  it('TRADE-011 / FRND-C10 / SEARCH-020 / SEARCH-050 / SEARCH-051 Sending filtered to Domain Calm: only Lone Card, still shown with "Locked" + the chip only, and Add aria-disabled; a "Calm" chip and "Showing 1 of 2 cards"', async () => {
    const t = await openTrade('/friends/trades/new?with=uB', { catalog: tradeCatalog() });
    await openPicker(t, 0);
    await tick(t, 'domain', 'Calm');
    expect(resultNames()).toEqual(['Lone Card']);
    const lone = results()[0];
    expect(Array.from(lone.querySelectorAll('.line')).map(txt)).toEqual(['LON-001', ', 1 in locked decks']); // the chip alone (its hidden lead ", ")
    expect(txt(lone.querySelector('.line.counts app-meta-chip'))).toBe(', 1 in locked decks'); // the chip with its hidden lead
    const add = lone.querySelector('.half--add')!;
    expect(add.getAttribute('aria-disabled')).toBe('true');
    const why = picker().querySelector(`#${add.getAttribute('aria-describedby')}`)!;
    expect(txt(why)).toBe('Locked');
    expect(why.querySelector('app-icon')).not.toBeNull();
    expect(Array.from(picker().querySelectorAll('.chip')).map((c) => txt(c))).toEqual([expect.stringContaining('Calm')]);
    expect(countLine()).toBe('Showing 1 of 2 cards');
    await close(t);
  });

  it('TRADE-012 / FRND-C10 / SEARCH-027 Receiving filtered to Set "Sample Grounds (SGP)": only Storm Caller, "SGP-007", "Can send 1" and the "2 in locked decks" chip', async () => {
    const t = await openTrade('/friends/trades/new?with=uB', { catalog: tradeCatalog() });
    await openPicker(t, 1);
    await tick(t, 'set', 'Sample Grounds (SGP)');
    expect(resultNames()).toEqual(['Storm Caller']);
    expect(Array.from(results()[0].querySelectorAll('.line')).map(txt)).toEqual(['SGP-007', 'Can send 1, 2 in locked decks']);
    expect(results()[0].querySelector('.half--add')!.getAttribute('aria-disabled')).toBeNull();
    await close(t);
  });

  it('TRADE-011 / SEARCH-023 / SEARCH-040 / SEARCH-052 Type Spell AND the name "arc" match nothing: "No cards match these filters." with Clear all, which brings Ion Arc back (the name stays)', async () => {
    const t = await openTrade('/friends/trades/new?with=uB', { catalog: tradeCatalog() });
    await openPicker(t, 0);
    await tick(t, 'cat', 'Spell');
    expect(resultNames()).toEqual(['Lone Card']);
    await type(t, 'arc');
    expect(results()).toHaveLength(0);
    expect(txt(picker().querySelector('app-empty-state'))).toContain('No cards match these filters.');
    (Array.from(picker().querySelectorAll<HTMLElement>('app-empty-state button')).find((b) => txt(b) === 'Clear all') as HTMLElement).click();
    await settle(t.h);
    expect(resultNames()).toEqual(['Ion Arc']);
    expect(picker().querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('arc');
    await close(t);
  });

  it('TRADE-011 / SEARCH-010 the name field narrows the results; Add on a filtered result adds one copy and keeps the picker open with "Added Ion Arc." and the search as it was', async () => {
    const t = await openTrade('/friends/trades/new?with=uB', { catalog: tradeCatalog() });
    await openPicker(t, 0);
    await type(t, 'ion');
    expect(resultNames()).toEqual(['Ion Arc']);
    (results()[0].querySelector('.half--add') as HTMLElement).click();
    await settle(t.h);
    expect(overlay()!.querySelector('app-trade-picker')).not.toBeNull();
    expect(txt(picker().querySelector('.pick-status'))).toBe('Added Ion Arc.');
    expect(picker().querySelector('.pick-status')!.getAttribute('aria-live')).toBe('polite');
    expect(picker().querySelector('.pick-status')!.getAttribute('role')).toBe('status');
    expect(results()[0].querySelector('.on-trade')).toBeNull(); // FRND-C11 (H-1423): the ×1 badge says it
    expect(picker().querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('ion');
    expect(columns(t)[0].querySelectorAll('.line')).toHaveLength(1);
    await close(t);
  });

  it('TRADE-012 / SEARCH-004 / SEARCH-052 without card data: no filter groups but More, results still listed and found by name; a name with no match offers Clear search', async () => {
    const t = await openTrade('/friends/trades/new?with=uB');
    await openPicker(t, 1);
    expect(groupButtons()).toEqual(['More']);
    expect(resultNames()).toEqual(['Lightning Rush', 'Storm Caller']);
    await type(t, 'storm');
    expect(resultNames()).toEqual(['Storm Caller']);
    await type(t, 'zzz');
    expect(txt(picker().querySelector('app-empty-state'))).toContain('No cards match “zzz”.');
    (Array.from(picker().querySelectorAll<HTMLElement>('app-empty-state button')).find((b) => txt(b) === 'Clear search') as HTMLElement).click();
    await settle(t.h);
    expect(resultNames()).toEqual(['Lightning Rush', 'Storm Caller']);
    await close(t);
  });

  it('SEARCH-052 (a), SEARCH-068 (e) / H-2152: Clear all under "No cards match these filters." puts the focus in the search box; the text stays', async () => {
    const t = await openTrade('/friends/trades/new?with=uB', { catalog: tradeCatalog() });
    await openPicker(t, 0);
    const bar = searchBarIn(picker());
    bar.filters.set({ ...emptyFilters(), cat: ['spell'] });
    bar.text.set('zzzz');
    await settle(t.h);
    const clear = picker().querySelector<HTMLButtonElement>('app-empty-state .clear-all')!;
    clear.focus();
    pressNoMatch(picker(), 'Clear all');
    await settle(t.h);
    expect(bar.filters()).toEqual(emptyFilters());
    expect(document.activeElement).toBe(picker().querySelector('input[type="search"]'));
    expect(bar.text()).toBe('zzzz');
    await close(t);
  });

  it('SPEC-014 AC 24 / SEARCH-052 (b), (c) (H-1080): `zzzz` with only Include rules text, Fits with no domain or Has all with no keyword shows "No cards match “zzzz”." with Clear search and no Clear all; the setting stays after Clear search', async () => {
    const t = await openTrade('/friends/trades/new?with=uB');
    await openPicker(t, 1);
    for (const c of NOT_FILTERS) {
      const bar = searchBarIn(picker());
      bar.filters.set(c.filters);
      bar.text.set('zzzz');
      await settle(t.h);
      expect(noMatchState(picker()), c.name).toEqual({ heading: 'No cards match “zzzz”.', buttons: ['Clear search'] });
      pressNoMatch(picker(), 'Clear search');
      await settle(t.h);
      expect(searchBarIn(picker()).text(), c.name).toBe('');
      expect(searchBarIn(picker()).filters(), c.name).toEqual(c.filters);
      expect(noMatchState(picker()).buttons, c.name).toEqual([]);
    }
    await close(t);
  });
});
