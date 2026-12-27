// SPEC-014 SEARCH-066 to SEARCH-069, AC 25 (H-1191). RJ 2026-12-10: "the add cards dialog for collection doesn't look the
// same for wishlist, spacing wise as well. i thought we would use the same reusable elemtn for both and for decks too";
// "if you're searching for any card to add it somewhere, that will look the same no matter where you're searching it
// from"; "actually just keep the deck editor the same as it is now". Hosts: the Wishlist's Add cards, Collection's
// Search for a card and the trade pickers; the deck editor is unchanged. jsdom has no layout: these check which shared
// parts each host renders, the behaviour and the stylesheets' numbers; the measured positions at 1440 and 390 are
// e2e/add-cards-h1191.e2e.ts.
/// <reference types="node" />
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCard, emptyWishlist, wantedCopies } from '../../core/wishlist/wishlist';
import { TradePicker, type PickRow, type TradePickerData } from '../../pages/trades/trade-picker';
import { AppDialog } from '../app-dialog';
import { CARD_SHEET_PANEL, SHEET_HEIGHT } from '../card-sheet/card-sheet';
import { resetDialogHistory } from '../dialog-history';
import { CollectionAddDialog, type CollectionAddDialogData } from '../import/collection-add-dialog';
import { catalogOf, fixtureCard } from '../search/search-fixtures';
import { WishlistAddDialog, type WishlistAddDialogData } from '../wishlist/wishlist-add-dialog';
import { ADD_CARDS_SORTS, AddCardsBody, AddCardsResultDef } from './add-cards-body';
import { addCardsDialogConfig } from './add-cards-shell';

@Component({ template: '' })
class Blank {}

// AC 25's catalog: Ion Arc OGN-012 (owned ×1), Kai'Sa, Survivor OGN-007 and OGN-007a, Gust and Zap (test values).
const ION = fixtureCard('Ion Arc', { domains: ['fury'] }, [{ set: 'OGN', number: '012', variant: 'base' }]);
const KAISA = fixtureCard("Kai'Sa, Survivor", { domains: ['chaos'] }, [
  { set: 'OGN', number: '007', variant: 'base' },
  { set: 'OGN', number: '007a', variant: 'alt-art' },
]);
const GUST = fixtureCard('Gust', { category: 'spell', type: 'Spell', domains: ['calm'] }, [{ set: 'SFD', number: '020', variant: 'base' }]);
const ZAP = fixtureCard('Zap', { category: 'spell', type: 'Spell', domains: ['fury'] }, [{ set: 'SFD', number: '021', variant: 'base' }]);
const catalog = catalogOf([ION, KAISA, GUST, ZAP]);
const ion = ION.printings[0].printingId;
const kaiAlt = KAISA.printings[1].printingId;

const text = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src/app', p), 'utf8');
const flat = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s+/g, ' ');

function wishlistData(): WishlistAddDialogData {
  const page = { w: emptyWishlist('2026-12-10T10:00:00.000Z') };
  return {
    catalog,
    bans: null,
    today: '2026-12-10',
    phone: false,
    ownedQuantity: () => 0,
    wanted: (k) => wantedCopies(page.w, k),
    anyWant: () => null,
    full: () => false,
    add: async (card) => {
      const r = addCard(page.w, card, '2026-12-10T10:00:00.000Z');
      page.w = r.wishlist;
      return r.outcome;
    },
    remove: async () => 'none',
  };
}

function collectionData(): CollectionAddDialogData {
  return { catalog, phone: false, ownedCopies: (id) => (id === ion ? 1 : 0), commit: async () => ({ status: 'written' }), failedAfterClose: () => undefined };
}

function tradeData(): TradePickerData & { added: string[] } {
  const added: string[] = [];
  const row = (card: typeof ION, i = 0, blocked: string | null = null): PickRow => ({
    cardKey: card.card.cardKey,
    copyKey: card.printings[i].printingId,
    name: card.card.name,
    printing: `${card.printings[i].setCode}-${card.printings[i].collectorNumber}`,
    thumb: null,
    countText: { text: '1 of 1 can be sent', chip: null },
    blocked,
    onTrade: added.filter((k) => k === card.card.cardKey).length,
    full: null,
  });
  const rows = signal<PickRow[]>([row(GUST), row(ION), row(KAISA, 0), row(KAISA, 1, 'All 1 are in locked decks.')]);
  return {
    title: 'Add your cards',
    rows,
    catalog: signal(catalog),
    add: (r) => {
      added.push(r.cardKey);
      rows.update((all) => all.map((x) => (x.cardKey === r.cardKey && x.copyKey === r.copyKey ? { ...x, onTrade: x.onTrade + 1 } : x)));
    },
    remove: (r) => {
      added.splice(added.lastIndexOf(r.cardKey), 1);
      rows.update((all) => all.map((x) => (x.cardKey === r.cardKey && x.copyKey === r.copyKey ? { ...x, onTrade: Math.max(0, x.onTrade - 1) } : x)));
    },
    none: 'Nothing to trade.',
    added,
  };
}

interface Plain {
  readonly id: string;
}

@Component({
  imports: [AddCardsBody, AddCardsResultDef],
  template: `
    <app-add-cards-body [(text)]="text" countId="plain-count" [results]="results()" [trackKey]="key">
      @if (notice()) {
        <p addCardsNotice class="host-notice">Something to say</p>
      }
      <ng-template appAddCardsResult let-r>
        <li class="plain" [attr.data-id]="r.id">{{ r.id }}</li>
      </ng-template>
    </app-add-cards-body>
  `,
})
class BodyHost {
  readonly text = signal('');
  readonly notice = signal(false);
  readonly results = signal<Plain[]>(Array.from({ length: 130 }, (_, i) => ({ id: `r${i}` })));
  readonly key = (r: Plain) => r.id;
}

async function settle(ms = 0): Promise<void> {
  TestBed.tick();
  await vi.advanceTimersByTimeAsync(ms);
  TestBed.tick();
}

describe('H-1191 one shared Add cards element (SPEC-014 SEARCH-066 to SEARCH-069, AC 25)', () => {
  let dialog: MatDialog;
  beforeEach(() => {
    vi.useFakeTimers();
    resetDialogHistory();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Blank }]),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MatDialog, useClass: AppDialog },
      ],
    });
    dialog = TestBed.inject(MatDialog);
  });
  afterEach(() => {
    dialog.closeAll();
    TestBed.tick();
    resetDialogHistory();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  const pane = () => document.querySelector<HTMLElement>('mat-dialog-container')!;

  async function openWishlist(): Promise<HTMLElement> {
    dialog.open(WishlistAddDialog, { data: wishlistData() });
    await settle();
    return pane();
  }
  async function openCollection(): Promise<HTMLElement> {
    dialog.open(CollectionAddDialog, { data: collectionData() });
    await settle();
    return pane();
  }
  async function openTrade(data = tradeData()): Promise<HTMLElement> {
    dialog.open(TradePicker, { data });
    await settle();
    return pane();
  }
  const hosts = [openWishlist, openCollection, () => openTrade()];
  async function closeAll(): Promise<void> {
    dialog.closeAll();
    await settle(400);
  }

  async function typeIn(scope: HTMLElement, value: string): Promise<void> {
    const input = scope.querySelector<HTMLInputElement>('app-card-search input[type="search"]')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle(400);
  }

  it('SEARCH-066 (a), (b), (e) / AC 25h, AC 25i / TRADE-011, TRADE-012: Wishlist Add cards, Search for a card and the trade picker render the shared shell, body and tile', async () => {
    for (const open of hosts) {
      const p = await open();
      expect(p.querySelectorAll('app-add-cards-shell')).toHaveLength(1);
      expect(p.querySelector('app-add-cards-shell app-add-cards-body')).not.toBeNull();
      const results = p.querySelectorAll('app-add-cards-body ul.results > li');
      expect(results.length).toBeGreaterThan(1);
      results.forEach((li) => expect(li.querySelector('app-add-cards-tile .face .overlay .half--add')).not.toBeNull());
      await closeAll();
    }
  });

  it('SEARCH-066 (c), (e) / AC 25h, AC 25g / DECK-112: no host file sets its own grid, gap, padding, head, body or empty-state layout; the deck editor does not use the element (RJ: "keep the deck editor the same")', () => {
    const hosts = [
      'shared/wishlist/wishlist-add-dialog.ts',
      'shared/import/collection-add-dialog.ts',
      'shared/import/collection-add-dialog.scss',
      'pages/trades/trade-picker.ts',
    ];
    for (const src of hosts.map(read).map(flat)) {
      expect(src).not.toMatch(/grid-template-columns/);
      expect(src).not.toMatch(/\.results\s*\{/);
      expect(src).not.toMatch(/\.sheet-body\s*\{|\.head\s*\{|\.foot\s*\{/);
      expect(src).not.toMatch(/<app-empty-state/);
      expect(src).not.toMatch(/sheet\.chrome/);
    }
    for (const src of hosts.filter((h) => h.endsWith('.ts')).map(read)) {
      expect(src).toContain('<app-add-cards-shell');
    }
    for (const f of readdirSync(resolve(process.cwd(), 'src/app/shared/deck-editor'))) expect(read(`shared/deck-editor/${f}`)).not.toContain('add-cards');
    // The one place for the grid: the body.
    const body = flat(read('shared/add-cards/add-cards-body.ts'));
    expect(body).toMatch(/\.results \{ display: grid; grid-template-columns: repeat\(auto-fill, minmax\(var\(--tile-min, 9rem\), 1fr\)\); gap: var\(--space-4\); margin: var\(--space-4\) 0 0;/);
    expect(body).toMatch(/@media \(max-width: 40rem\) \{ \.results \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); gap: var\(--space-2\); \} \}/);
  });

  it('SEARCH-067 (a), (b), (d) / AC 25a, 25b: one dialog config: 64rem (at most 100vw - 2rem) x 90vh with focus in the search box above 40rem; the OWN-163 sheet with focus on the sheet at 40rem and below', () => {
    const desk = addCardsDialogConfig(false);
    expect(desk.width).toBe('min(64rem, calc(100vw - 2rem))');
    expect(desk.maxHeight).toBe('90vh');
    expect(desk.autoFocus).toBe('input[type="search"]');
    const phone = addCardsDialogConfig(true);
    expect(phone.panelClass).toContain(CARD_SHEET_PANEL);
    expect(phone.height).toBe(SHEET_HEIGHT);
    expect(phone.autoFocus).toBe('dialog');
    for (const page of ['pages/wishlist/wishlist-page.ts', 'pages/collection/collection-page.ts', 'pages/trades/trade-editor.ts']) {
      expect(read(page)).toContain('...addCardsDialogConfig(');
    }
    const shell = flat(read('shared/add-cards/add-cards-shell.scss'));
    // (a): 90vh, head 24 / 24 / 12, body 0 24 24 (16 with a footer), footer 12 24 16.
    expect(shell).toContain('height: 90vh;');
    expect(shell).toContain('.head { flex: none; padding: var(--space-5) var(--space-5) var(--space-3);');
    expect(shell).toContain('padding: 0 var(--space-5) var(--space-5);');
    expect(shell).toContain('--content-gutter: var(--space-5);');
    expect(shell).toContain('.foot { padding: var(--space-3) var(--space-5) var(--space-4); }');
    // (b): the footer at least 56 px, 12 px top, the bottom safe area once (the body takes none with a footer).
    expect(shell).toContain('min-height: 56px;');
    expect(shell).toContain('padding: var(--space-3) var(--space-4) calc(var(--space-3) + env(safe-area-inset-bottom));');
    expect(shell).toMatch(/:host\(\.add-cards-shell--foot\) \.sheet-body \{ padding-bottom: var\(--space-4\); \}/);
    expect(shell.match(/safe-area-inset-bottom/g)).toHaveLength(1);
  });

  it('SEARCH-067 (b) / SEARCH-066 host table / AC 25f: Collection has the list footer, the trade picker its Close footer as built, the Wishlist none', async () => {
    expect((await openWishlist()).querySelector('.foot')).toBeNull();
    await closeAll();
    expect(text((await openTrade()).querySelector('app-add-cards-shell > .foot button'))).toBe('Close');
    await closeAll();
    const c = await openCollection();
    expect(c.querySelector('app-add-cards-shell > .foot .totals')).not.toBeNull();
  });

  it('SEARCH-067 (c) / TRADE-011: the head\'s Close (and the footer\'s) closes the trade picker', async () => {
    const p = await openTrade();
    expect(p.querySelector('.close-button')!.getAttribute('aria-label')).toBe('Close');
    p.querySelector<HTMLButtonElement>('.close-button')!.click();
    await settle(400);
    expect(document.querySelector('app-trade-picker')).toBeNull();
  });

  it('SEARCH-068 (e) / AC 25d: "No cards match “zzzz”." with Clear search, which empties the box and puts focus in it, in every host (the trade pickers too, AC 25i)', async () => {
    for (const open of hosts) {
      const p = await open();
      await typeIn(p, 'zzzz');
      expect(text(p.querySelector('app-empty-state h2'))).toBe('No cards match “zzzz”.');
      const clear = Array.from(p.querySelectorAll<HTMLButtonElement>('app-empty-state button')).find((b) => text(b) === 'Clear search')!;
      clear.focus();
      clear.click();
      await settle(200);
      const input = p.querySelector<HTMLInputElement>('app-card-search input[type="search"]')!;
      expect(input.value).toBe('');
      expect(document.activeElement).toBe(input);
      await closeAll();
    }
  });

  it('SEARCH-068 (d), SEARCH-083 (b), (c), (e) / AC 38, AC 39: 60 results first; Show more cards (always seen without an IntersectionObserver) adds 60; a changed result keeps them, a new query starts again at 60', async () => {
    const f = TestBed.createComponent(BodyHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const count = () => el.querySelectorAll('li.plain').length;
    expect(count()).toBe(60);
    const more = () => Array.from(el.querySelectorAll<HTMLButtonElement>('button.more')).find((b) => text(b) === 'Show more cards');
    expect(more()!.classList).not.toContain('more--quiet');
    more()!.click();
    f.detectChanges();
    expect(count()).toBe(120);
    f.componentInstance.results.update((all) => all.map((r) => ({ ...r })));
    f.detectChanges();
    expect(count()).toBe(120);
    more()!.click();
    f.detectChanges();
    expect(count()).toBe(130);
    expect(more()).toBeUndefined();
    f.componentInstance.text.set('r1');
    f.detectChanges();
    await settle();
    f.detectChanges();
    expect(count()).toBe(60);
  });

  it('SEARCH-068 (b): the notice slot shows only when the host has something to say', () => {
    const f = TestBed.createComponent(BodyHost);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.notice')!.children).toHaveLength(0);
    f.componentInstance.notice.set(true);
    f.detectChanges();
    expect(text(el.querySelector('.notice .host-notice'))).toBe('Something to say');
    expect(flat(read('shared/add-cards/add-cards-body.ts'))).toContain('.notice { margin-top: var(--space-3); } .notice:empty { display: none; }');
  });

  it("SEARCH-069 (b), (c) / AC 25c: Kai'Sa OGN-007a in Search for a card: the name then its printing label under the art; at 99 the help sits on the art's bottom edge, not in the flow", async () => {
    const p = await openCollection();
    const li = p.querySelector<HTMLElement>(`li.result[data-printing="${kaiAlt}"]`)!;
    const tile = li.querySelector('app-add-cards-tile')!;
    const kids = Array.from(tile.children).map((c) => c.className.split(' ')[0]);
    expect(kids.slice(0, 3)).toEqual(['face', 'name', 'line']);
    expect(text(tile.querySelector('.name'))).toBe("Kai'Sa, Survivor");
    expect(text(tile.querySelector('.line.printing'))).toBe('OGN-007a Alt Art');
    const add = li.querySelector<HTMLButtonElement>('.half--add')!;
    for (let i = 0; i < 99; i++) {
      add.click();
      await settle();
    }
    const help = li.querySelector('.help')!;
    expect(text(help)).toBe('You can add up to 99 copies of one printing at once.');
    expect(help.parentElement!.classList).toContain('face');
    expect(add.getAttribute('aria-describedby')).toBe(help.id);
    const tileCss = flat(read('shared/add-cards/add-cards-tile.scss'));
    expect(tileCss).toContain(':host { display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }');
    expect(tileCss).toMatch(/\.name \{[^}]*font-size: var\(--font-size-sm\); font-weight: 600; line-height: 1\.3;/);
    expect(tileCss).toMatch(/\.help \{ position: absolute; right: 0; bottom: 0; left: 0;[^}]*padding: var\(--space-1\) var\(--space-2\);/);
    expect(tileCss).toMatch(/\.line \{ color: var\(--color-text-muted\); font-size: var\(--font-size-xs\);/);
  });

  it('SEARCH-069 (d), (e) / AC 25f, AC 25i / SEARCH-064 / TRADE-011 (H-1201): one tap-to-add overlay and the ×N at the middle right in every host: "Add 1" alone at 0, then "Add 1" over "Remove 1"; in the trade picker Remove 1 lowers the trade line and at 0 the split closes', async () => {
    for (const open of [openWishlist, openCollection]) {
      const p = await open();
      const li = p.querySelector<HTMLElement>('li.result')!;
      li.querySelector<HTMLButtonElement>('.half--add')!.click();
      await settle();
      expect(text(li.querySelector('.half--remove'))).toBe('Remove 1');
      expect(li.querySelector('app-count-badge .badge')!.classList).toContain('middle');
      await closeAll();
    }
    const data = tradeData();
    const p = await openTrade(data);
    const ionLi = () => p.querySelector<HTMLElement>(`li.result[data-pick="${ION.card.cardKey}|${ion}"]`)!;
    expect(ionLi().querySelector('.half--remove')).toBeNull();
    const addBtn = ionLi().querySelector<HTMLButtonElement>('.half--add')!;
    addBtn.click();
    await settle();
    addBtn.click();
    await settle();
    expect(data.added).toEqual([ION.card.cardKey, ION.card.cardKey]);
    expect(text(ionLi().querySelector('app-count-badge .badge'))).toBe('×2');
    expect(ionLi().querySelector('app-count-badge .badge')!.classList).toContain('middle');
    expect(ionLi().querySelector('app-add-cards-tile')!.classList).toContain('add-cards-tile--split');
    const remove = () => ionLi().querySelector<HTMLButtonElement>('.half--remove');
    expect(text(remove())).toBe('Remove 1');
    expect(remove()!.getAttribute('aria-label')).toBe('Remove 1 Ion Arc (OGN-012) from the trade');
    expect(ionLi().querySelector('.on-trade')).toBeNull(); // FRND-C11 (H-1423): no "On trade: n" line, the ×N badge carries the count
    remove()!.click();
    await settle();
    expect(data.added).toEqual([ION.card.cardKey]);
    expect(text(ionLi().querySelector('app-count-badge .badge'))).toBe('×1');
    remove()!.focus();
    remove()!.click();
    await settle();
    expect(data.added).toEqual([]);
    expect(remove()).toBeNull();
    expect(ionLi().querySelector('app-count-badge .badge')).toBeNull();
    expect(document.activeElement).toBe(ionLi().querySelector('.half--add'));
    await vi.advanceTimersByTimeAsync(0);
    expect(text(p.querySelector('.pick-status'))).toBe('Removed one Ion Arc.');
    // A locked printing: Add 1 is aria-disabled, its reason (with the lock) sits on the art and describes it.
    const locked = p.querySelector<HTMLElement>(`li.result[data-pick="${KAISA.card.cardKey}|${kaiAlt}"]`)!;
    const add = locked.querySelector('.half--add')!;
    expect(add.getAttribute('aria-disabled')).toBe('true');
    const why = locked.querySelector(`#${add.getAttribute('aria-describedby')}`)!;
    expect(why.classList).toContain('help');
    expect(text(why)).toBe('All 1 are in locked decks.');
    expect(why.querySelector('app-icon')).not.toBeNull();
  });

  it('AC 25i / TRADE-011 (0.1.17): the trade picker\'s Set & number lists OGN-007, OGN-007a, OGN-012, then SFD; Name keeps name, then printing', async () => {
    dialog.open(TradePicker, { data: tradeData() });
    await settle();
    const picker = () => document.querySelector('app-trade-picker')!;
    const order = () => Array.from(picker().querySelectorAll<HTMLElement>('li.result')).map((li) => text(li.querySelector('.line')));
    expect(order()).toEqual(['SFD-020', 'OGN-012', 'OGN-007', 'OGN-007a']);
    const ref = dialog.openDialogs[0];
    (ref.componentInstance as unknown as { sort: { set(v: string): void } }).sort.set('set');
    await settle();
    expect(order()).toEqual(['OGN-007', 'OGN-007a', 'OGN-012', 'SFD-020']);
  });

  it('SEARCH-066 host table / AC 25e, AC 25i / TRADE-011, TRADE-012: every host (the trade pickers too) offers Name and Set & number, Name selected', async () => {
    expect(ADD_CARDS_SORTS.map((s) => s.label)).toEqual(['Name', 'Set & number']);
    for (const open of hosts) {
      const p = await open();
      expect(text(p.querySelector('.sort-select'))).toBe('Name');
      await closeAll();
    }
  });
});
