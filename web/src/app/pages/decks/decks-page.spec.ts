/**
 * `/decks` "Import deck" (SPEC-005 OWN-008, OWN-094, OWN-157; SPEC-006 DECK-001; SPEC-010 SYNC-159; H-176, H-789).
 * Gate open; the gate itself is covered in pages/gated-pages.spec.ts.
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Subject, of } from 'rxjs';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { CardData, CatalogResult } from '../../core/cards/card-data';
import { makeCatalog, makeDeck } from '../../core/decks/engine-fixtures';
import { type BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { trackRouteTransition } from '../../shared/route-transition';

const CATALOG = makeCatalog(['Gust']);

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const dialogTitle = () => text(document.querySelector('mat-dialog-container h2')) || null;

/** `phone`: the BreakpointObserver reports the 40rem phone query as matching (OWN-157 (b)). */
async function setup(url: string, decks = 0, phone = false, before?: (stores: BrowserStores) => Promise<void>) {
  const backend = new MemoryBackend();
  const stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  for (let i = 0; i < decks; i++) {
    await stores.raw.decks.put(makeDeck(`00000000-0000-4000-9000-${String(i).padStart(12, '0')}`, `Deck ${i}`, { main: [['Gust', 1]] }));
  }
  await before?.(stores);
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(), // H-679
    loadCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: CATALOG }),
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: CATALOG }),
    loadBans: async () => null,
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: CardData, useValue: cardData },
      provideRouter(routes, withComponentInputBinding()),
      provideOpenGate(),
      provideTestStores(stores),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ...(phone
        ? [
            {
              provide: BreakpointObserver,
              useValue: {
                observe: (q: string) => of({ matches: q.includes('max-width'), breakpoints: {} }),
                isMatched: (q: string) => q.includes('max-width'),
              },
            },
          ]
        : []),
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  await settle(harness);
  return { harness, el: harness.routeNativeElement as HTMLElement };
}

async function settle(harness: RouterTestingHarness): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

describe('DecksPage Import deck (OWN-008, OWN-094, DECK-001, SYNC-159)', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    document.documentElement.classList.remove('has-fab');
    vi.restoreAllMocks();
  });

  it('OWN-008 / DECK-001 no decks, H-1422 D1 / D2: "No decks yet" with no sentence and no page lede, an Import deck button only (no Tournaments link, AC 22); no floating button', async () => {
    const { el, harness } = await setup('/decks');
    expect(text(el.querySelector('app-empty-state h2'))).toBe('No decks yet');
    expect(el.querySelector('app-empty-state p')).toBeNull();
    expect(el.querySelector('.page-lede')).toBeNull();
    const button = Array.from(el.querySelectorAll('app-empty-state button')).find((b) => text(b) === 'Import deck') as HTMLButtonElement;
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    // OWN-008 / AC 22 (v0.41, H-1193): no link to /tournaments; Import deck is the one filled main action.
    expect(el.querySelector('app-empty-state a[href="/tournaments"]')).toBeNull();
    expect(Array.from(el.querySelectorAll('app-empty-state a, app-empty-state button')).map(text)).not.toContain('Tournaments');
    expect(button.classList).not.toContain('button--outlined');
    expect(el.querySelector('app-page-fab')).toBeNull();
    expect(el.querySelector('a[href^="/import"]')).toBeNull();
    button.click();
    await settle(harness);
    expect(dialogTitle()).toBe('Import deck');
  });

  it('OWN-157 (a) / AC 81 / DECK-001 (a) / SPEC-006 AC 64 at desktop width: one filled "Add deck" button, no New deck button and no floating button; its menu lists New deck then Import deck', async () => {
    const { el, harness } = await setup('/decks', 2);
    const add = el.querySelector<HTMLButtonElement>('header .page-title-row button.add-deck')!;
    expect(text(add)).toBe('Add deck');
    expect(add.getAttribute('aria-haspopup')).toBe('menu');
    expect(el.querySelector('app-page-fab')).toBeNull();
    expect(Array.from(el.querySelectorAll('header a, header button')).filter((b) => text(b) === 'New deck')).toHaveLength(0);
    add.click();
    await settle(harness);
    const items = Array.from(document.querySelectorAll<HTMLElement>('.add-deck-menu [mat-menu-item]'));
    expect(items.map(text)).toEqual(['New deck', 'Import deck']);
    expect(items[0].getAttribute('href')).toBe('/decks/new');
    items[1].click();
    await settle(harness);
    expect(dialogTitle()).toBe('Import deck');
    expect(TestBed.inject(Router).url).toBe('/decks');
    // OWN-157 (d): focus returns to the Add deck button when the dialog closes.
    TestBed.inject(MatDialog).closeAll();
    await vi.waitFor(async () => {
      await settle(harness);
      expect(document.activeElement).toBe(add);
    });
  });

  it('OWN-157 (b) / AC 81 at phone width: one floating "Add deck" button (add icon, has popup dialog) right after the header and no title-row button; it opens the "Add deck" sheet with New deck first, then Import deck', async () => {
    const { el, harness } = await setup('/decks', 2, true);
    expect(el.querySelector('button.add-deck')).toBeNull();
    const fab = el.querySelector<HTMLButtonElement>('app-page-fab button')!;
    expect(text(fab)).toBe('Add deck');
    expect(fab.getAttribute('aria-haspopup')).toBe('dialog');
    expect(el.querySelector('header.page-header')!.compareDocumentPosition(fab) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(el.querySelector('app-empty-state')).toBeNull();
    fab.click();
    await settle(harness);
    expect(dialogTitle()).toBe('Add deck');
    const rows = Array.from(document.querySelectorAll<HTMLButtonElement>('app-add-deck-sheet button.option'));
    expect(rows.map((r) => text(r.querySelector('.option-label')))).toEqual(['New deck', 'Import deck']);
    // H-1422 D8: the rows carry no hint lines.
    expect(document.querySelectorAll('app-add-deck-sheet .option-hint')).toHaveLength(0);
    expect(rows.map((r) => r.getAttribute('aria-describedby'))).toEqual([null, null]);
    rows[1].click();
    await vi.waitFor(async () => {
      await settle(harness);
      expect(dialogTitle()).toBe('Import deck');
    });
    expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
    expect(TestBed.inject(Router).url).toBe('/decks');
  });

  it('OWN-157 (b) at phone width: New deck in the Add deck sheet closes it and opens /decks/new', async () => {
    const { el, harness } = await setup('/decks', 2, true);
    el.querySelector<HTMLButtonElement>('app-page-fab button')!.click();
    await settle(harness);
    document.querySelector<HTMLButtonElement>('app-add-deck-sheet button.option[data-choice="new"]')!.click();
    await vi.waitFor(async () => {
      await settle(harness);
      expect(TestBed.inject(Router).url).toBe('/decks/new');
    });
    expect(document.querySelector('app-add-deck-sheet')).toBeNull();
  });

  it('SYNC-159 (c) / AC 80 /decks?import=1 opens Import deck once and the address becomes /decks', async () => {
    const { harness } = await setup('/decks?import=1');
    await vi.waitFor(async () => {
      await settle(harness);
      expect(dialogTitle()).toBe('Import deck');
    });
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/decks'));
    expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
  });

  it('H-1505 /decks?import=1: Import deck waits for the running route view transition, then opens once', async () => {
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r)));
    try {
      const { harness } = await setup('/decks?import=1');
      await vi.waitFor(async () => {
        await settle(harness);
        expect(TestBed.inject(Router).url).toBe('/decks'); // the launch was handled
      });
      await settle(harness);
      expect(dialogTitle()).toBeNull(); // not while the transition runs
      finish();
      await vi.waitFor(async () => {
        await settle(harness);
        expect(dialogTitle()).toBe('Import deck');
      });
      expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
    } finally {
      finish();
    }
  });

  it('H-1505 /decks?import=1: leaving the page while Import deck waits opens nothing', async () => {
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r)));
    try {
      const { harness } = await setup('/decks?import=1');
      await vi.waitFor(async () => {
        await settle(harness);
        expect(TestBed.inject(Router).url).toBe('/decks');
      });
      await harness.navigateByUrl('/privacy');
      finish();
      await settle(harness);
      expect(dialogTitle()).toBeNull();
    } finally {
      finish();
    }
  });

  it('SYNC-159 (c) / AC 80 / H-189 / OWN-157 (d) /decks?import=1 on a phone then close: focus returns to the floating Add deck, not <body>', async () => {
    const { harness, el } = await setup('/decks?import=1', 2, true);
    await vi.waitFor(async () => {
      await settle(harness);
      expect(dialogTitle()).toBe('Import deck');
    });
    TestBed.inject(MatDialog).closeAll();
    await vi.waitFor(async () => {
      await settle(harness);
      expect(document.activeElement).toBe(el.querySelector('app-page-fab button'));
    });
  });

  it('SYNC-159 (c) / H-189 /decks?import=1 with no decks then close: focus goes to the empty state Import deck', async () => {
    const { harness, el } = await setup('/decks?import=1');
    await vi.waitFor(async () => {
      await settle(harness);
      expect(dialogTitle()).toBe('Import deck');
    });
    TestBed.inject(MatDialog).closeAll();
    await vi.waitFor(async () => {
      await settle(harness);
      expect(document.activeElement).toBe(el.querySelector('app-empty-state button'));
    });
  });

  it('OWN-105 (b) (H-060 replaces the "N decks saved." placeholder): the count line reads "N decks" / "1 deck"', async () => {
    const two = await setup('/decks', 2);
    expect(text(two.el.querySelector('.count-line'))).toBe('2 decks');
    TestBed.resetTestingModule();
    const one = await setup('/decks', 1);
    expect(text(one.el.querySelector('.count-line'))).toBe('1 deck');
  });

  it('SYNC-159 (c) /decks?import=yes is ignored and left alone', async () => {
    const { harness } = await setup('/decks?import=yes');
    await settle(harness);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/decks?import=yes');
  });
});

describe('DecksPage hidden mark (SPEC-018 FRND-041; H-833)', () => {
  it("FRND-041: a hidden deck's tile shows 'Hidden from friends' (the owner's view); the others show nothing", async () => {
    const hiddenId = '00000000-0000-4000-9000-000000000001';
    const { el } = await setup('/decks', 2, false, async (stores) => {
      await stores.sharing.save({
        schemaVersion: 1,
        updatedAt: '2026-12-05T10:00:00.000Z',
        hiddenDecks: { [hiddenId]: { h: true, t: Date.UTC(2026, 11, 5, 10) } },
        hiddenFolders: {},
        hiddenCards: {},
      });
    });
    const tiles = Array.from(el.querySelectorAll('app-deck-tile'));
    expect(tiles).toHaveLength(2);
    const marks = tiles.map((t) => text(t.querySelector('app-hidden-badge')) || null);
    expect(marks.filter(Boolean)).toEqual(['Hidden from friends']);
    expect(text(tiles[marks.findIndex(Boolean)])).toContain('Deck 1');
  });
});
