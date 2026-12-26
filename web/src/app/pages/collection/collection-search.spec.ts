import { provideTestStores } from '../../core/storage/testing/test-stores';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Location } from '@angular/common';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Subject, of } from 'rxjs';
import { routes } from '../../app.routes';
import { CardData, CatalogResult } from '../../core/cards/card-data';
import type { BanListFile, CollectionCatalogView, StoredCollection } from '../../core/decks';
import { BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { MAIN_BINDER, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { FixtureCard, catalogOf, fixtureCard, ownAll } from '../../shared/search/search-fixtures';
import type { StoredTags } from '../../shared/storage/records';

/**
 * H-710: the SPEC-014 search on Collection (COLL-111), through the page. Card names follow SPEC-007 AC 32 / 45;
 * attribute values are invented fixture values (SEARCH-007).
 */

const BANS: BanListFile = {
  schemaVersion: 1,
  dataVersion: 'test',
  lastVerified: '2026-11-01',
  lists: [{ format: 'standard', region: 'global', status: 'verified', waves: [] }],
};

interface Setup {
  collection: StoredCollection;
  catalog: CollectionCatalogView;
  bans?: BanListFile | null;
  phone?: boolean;
  /** One copy of each of these in Main binder. */
  binder?: readonly FixtureCard[];
  tags?: StoredTags;
}

let stores: BrowserStores;

async function setup(url: string, s: Setup) {
  const backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  await stores.raw.collection.save(s.collection);
  if (s.binder)
    await stores.raw.folders.save(
      ionFolders({ [MAIN_BINDER]: Object.fromEntries(s.binder.map((c) => [c.card.cardKey, { [c.printings[0].printingId]: 1 }])) }),
    );
  if (s.tags) backend.set(STORAGE_KEYS.tags, JSON.stringify(s.tags));
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: s.catalog }),
    loadSnapshotCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: s.catalog }),
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: s.catalog }),
    loadBans: async () => s.bans ?? null,
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      { provide: CardData, useValue: cardData },
      provideOpenGate(),
      ...(s.phone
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
  return harness;
}

async function settle(harness: RouterTestingHarness, ms = 0) {
  if (ms) await new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 3; i++) {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const el = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const countLine = (h: RouterTestingHarness) => el(h).querySelector('#count-line')?.textContent?.trim();
const path = () => TestBed.inject(Location).path();
const chips = (h: RouterTestingHarness) =>
  [...el(h).querySelectorAll<HTMLButtonElement>('app-card-search .chip')].map((c) => c.getAttribute('aria-label'));
const groupButton = (h: RouterTestingHarness, id: string) =>
  el(h).querySelector<HTMLButtonElement>(`app-card-search .filter-button[data-group="${id}"]`);
const notices = (h: RouterTestingHarness) => [...el(h).querySelectorAll('.notice')].map((n) => n.textContent ?? '');

/** Opens a group's menu and clicks the row whose text starts with `label`. */
async function pick(h: RouterTestingHarness, group: string, label: string) {
  groupButton(h, group)!.click();
  await settle(h);
  const row = [...document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')].find((b) =>
    b.textContent?.trim().startsWith(label),
  );
  expect(row, `${group} menu row ${label}`).toBeTruthy();
  row!.click();
  await settle(h);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); // leave the menu
  document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
  await settle(h);
}

async function removeChip(h: RouterTestingHarness, text: string) {
  el(h).querySelector<HTMLButtonElement>(`app-card-search .chip[aria-label="Remove filter: ${text}"]`)!.click();
  await settle(h);
}

// ---- SPEC-007 AC 45 data: AC 32's Kai'Sa tiles plus Lightning Rush 3 × an SFD printing (Rare)
const kaisa = fixtureCard('Kai\'Sa, Survivor', { domains: ['Fury'] }, [
  { set: 'OGN', number: '007', rarity: 'Epic' },
  { set: 'OGN', number: '007a', rarity: 'Epic', variant: 'showcase' },
]);
const rush = fixtureCard('Lightning Rush', { domains: ['Calm'], category: 'spell', type: 'Spell' }, [
  { set: 'SFD', number: '020', rarity: 'Rare' },
]);
const ac45 = (cards: { kaisa: FixtureCard; rush: FixtureCard } = { kaisa, rush }): Setup => ({
  catalog: catalogOf([cards.kaisa, cards.rush]),
  collection: ownAll([
    { card: cards.kaisa, copies: [2, 3], unassigned: 1 },
    { card: cards.rush, copies: [3] },
  ]),
});

describe('Collection search and filters (H-710, SPEC-014 Collection host)', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));

  it('SPEC-007 AC 45 / COLL-111: Domain = Fury, chip, "Showing 1 of 2 cards" (distinct cards, UI sweep 2026-12-13 finding 3), URL; Set = SFD instead; no Owned group; Clear all', async () => {
    const h = await setup('/collection', ac45());
    expect(countLine(h)).toBe('9 copies of 2 cards');
    await pick(h, 'domain', 'Fury');
    expect(chips(h)).toEqual(['Remove filter: Fury']);
    expect(countLine(h)).toBe('Showing 1 of 2 cards');
    expect(el(h).querySelectorAll('app-collection-tile')).toHaveLength(3);
    expect(path()).toBe('/collection?domain=Fury');
    expect(groupButton(h, 'domain')!.textContent).toContain('Domain1, 1 selected') // the count chip is aria-hidden; the hidden text speaks it;

    await removeChip(h, 'Fury');
    await pick(h, 'set', 'Spiritforged (SFD)');
    const tiles = [...el(h).querySelectorAll('app-collection-tile button')].map((b) => b.getAttribute('aria-label'));
    expect(tiles).toHaveLength(1);
    expect(tiles[0]).toMatch(/^Lightning Rush, SFD-020/);
    expect(path()).toBe('/collection?set=SFD');

    // COLL-111 (c), (h): no Owned group, no tag, quantity or decks filter; Location is not a group either.
    const ids = [...el(h).querySelectorAll('app-card-search .filter-button')].map((b) => b.getAttribute('data-group'));
    expect(ids).toEqual(['domain', 'cat', 'rarity', 'set', 'more']);
    groupButton(h, 'more')!.click();
    await settle(h);
    const more = document.querySelector('.mat-mdc-menu-panel')!.textContent ?? '';
    for (const word of ['Owned', 'Location', 'tags', 'Quantity', 'Decks']) expect(more).not.toContain(word);
    expect(more).toContain('Include rules text');
    document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
    await settle(h);

    el(h).querySelector<HTMLButtonElement>('app-card-search .clear-all')!.click();
    await settle(h);
    expect(el(h).querySelectorAll('app-collection-tile')).toHaveLength(4);
    expect(countLine(h)).toBe('9 copies of 2 cards');
    expect(path()).toBe('/collection');
  });

  it('SPEC-007 AC 45 / SPEC-014 AC 6 / SEARCH-004: real data with every domains null has no Domain button; its URL key is ignored with no notice', async () => {
    const bare = {
      kaisa: fixtureCard('Kai\'Sa, Survivor', {}, kaisa.printings.map((p) => ({ set: p.setCode, number: p.collectorNumber }))),
      rush: fixtureCard('Lightning Rush', {}, [{ set: 'SFD', number: '020' }]),
    };
    const h = await setup('/collection?domain=Fury&might=3', ac45(bare));
    expect(groupButton(h, 'domain')).toBeNull();
    expect(groupButton(h, 'might')).toBeNull();
    expect(chips(h)).toEqual([]);
    expect(el(h).querySelectorAll('app-collection-tile')).toHaveLength(4);
    expect(notices(h).some((n) => n.includes('not found'))).toBe(false);
    expect(path()).toBe('/collection');
  });

  describe('SPEC-014 AC 13 / SEARCH-070, SEARCH-071: the Collection URL', () => {
    const fury = fixtureCard('Fury Card', { domains: ['Fury'], stats: { energy: 2 } });
    const calm = fixtureCard('Calm Card', { domains: ['Calm'], stats: { energy: 9 } });
    const both = fixtureCard('Fury Calm Card', { domains: ['Fury', 'Calm'], stats: { energy: 4 } });
    const data = (): Setup => ({
      catalog: catalogOf([fury, calm, both]),
      collection: ownAll([
        { card: fury, copies: [1] },
        { card: calm, copies: [1] },
        { card: both, copies: [1] },
      ]),
      bans: BANS,
    });
    const url = '/collection?domain=Fury,Calm&domainMode=fits&energy=2,7plus&ban=hide';

    it('the query shows from the URL, the URL is kept, and it comes back from memory after leaving', async () => {
      const h = await setup(url, data());
      expect(chips(h)).toEqual([
        'Remove filter: Fits: Fury, Calm',
        'Remove filter: Energy 2',
        'Remove filter: Energy 7+',
        'Remove filter: Hide banned',
      ]);
      expect(countLine(h)).toBe('Showing 2 of 3 cards');
      expect(path()).toBe(url);
      await TestBed.inject(Router).navigateByUrl('/privacy');
      await settle(h);
      await TestBed.inject(Router).navigateByUrl('/collection');
      await settle(h);
      expect(chips(h)).toHaveLength(4);
      expect(path()).toBe(url);
    });

    it('AC 13 as written, `cost=2,7plus`, opens as the Energy row (H-742) and is written back as `energy`', async () => {
      const h = await setup('/collection?domain=Fury,Calm&domainMode=fits&cost=2,7plus&ban=hide', data());
      expect(chips(h)).toContain('Remove filter: Energy 7+');
      expect(notices(h).some((n) => n.includes('not found'))).toBe(false);
      expect(path()).toBe(url);
    });

    it('?set=ZZZ with no entry in set ZZZ: "Some link filters were ignored."', async () => {
      const h = await setup('/collection?set=ZZZ', data());
      expect(notices(h).some((n) => n.includes('Some link filters were ignored.'))).toBe(true);
      expect(el(h).querySelectorAll('app-collection-tile')).toHaveLength(3);
      expect(path()).toBe('/collection');
    });
  });

  it('H-744 SEARCH-070: a keyword with a comma in the URL is one value, shows as one chip and is written back unchanged', async () => {
    const card = fixtureCard('Comma Card', { keywords: ['Fury, Fire', 'Shield'] });
    const plain = fixtureCard('Plain Card', { keywords: ['Shield'] });
    const h = await setup('/collection?kw=Fury%252C%2520Fire', {
      catalog: catalogOf([card, plain]),
      collection: ownAll([
        { card, copies: [1] },
        { card: plain, copies: [1] },
      ]),
    });
    expect(chips(h)).toEqual(['Remove filter: Fury, Fire']);
    expect(countLine(h)).toBe('Showing 1 of 2 cards');
    expect(notices(h).some((n) => n.includes('not found'))).toBe(false);
    expect(path()).toBe('/collection?kw=Fury%252C%2520Fire');
  });

  it('H-744 COLL-015 / COLL-111 (b): unresolved cards show with no filter and are hidden while a filter is on (kept; they have no card data, so even Unknown cannot match them)', async () => {
    const card = fixtureCard('Known Card', { domains: ['Fury'] });
    const collection = ownAll([{ card, copies: [1] }]);
    collection.cards['not in the catalog'] = { quantity: 1, byPrinting: {} };
    const h = await setup('/collection', { catalog: catalogOf([card]), collection });
    expect(el(h).textContent).toContain('Unresolved cards');
    await pick(h, 'domain', 'Fury');
    expect(el(h).textContent).not.toContain('Unresolved cards');
  });

  it('H-744 SEARCH-028: the Keywords menu opens on its "Filter keywords" field; ArrowDown goes to the first rowand typing filters it', async () => {
    const card = fixtureCard('Comma Card', { keywords: ['Fury, Fire', 'Shield'] });
    const h = await setup('/collection', { catalog: catalogOf([card]), collection: ownAll([{ card, copies: [1] }]) });
    groupButton(h, 'kw')!.click();
    await settle(h, 20);
    const field = document.querySelector<HTMLInputElement>('.mat-mdc-menu-panel input[aria-label="Filter keywords"]')!;
    expect(document.activeElement).toBe(field);
    field.value = 'shi';
    field.dispatchEvent(new Event('input'));
    await settle(h);
    expect([...document.querySelectorAll('.mat-mdc-menu-panel [role="menuitemcheckbox"]')].map((b) => b.textContent?.trim())).toEqual([
      expect.stringContaining('Shield'),
    ]);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await settle(h);
    expect(document.activeElement?.getAttribute('role') ?? '').toMatch(/^menuitem/);
  });

  it('SPEC-014 AC 24 / SEARCH-052 (b), (c) (H-1080): text with only Include rules text, Fits with no domain or Has all with no keyword is the text state (Clear search, no Clear all); the toggle and the mode stay', async () => {
    const fury = fixtureCard('Fury Bolt', { domains: ['Fury'], keywords: ['Shield'] });
    const calm = fixtureCard('Calm Wave', { domains: ['Calm'], keywords: ['Tank'] });
    const data = { catalog: catalogOf([fury, calm]), collection: ownAll([{ card: fury, copies: [1] }, { card: calm, copies: [1] }]) };
    const buttons = (h: RouterTestingHarness) => [...el(h).querySelectorAll<HTMLButtonElement>('app-empty-state button')].map((b) => b.textContent?.trim());
    for (const extra of ['rules=1', 'domainMode=fits', 'kwMode=all']) {
      TestBed.resetTestingModule();
      const h = await setup(`/collection?q=zzzz&${extra}`, data);
      expect(el(h).querySelector('app-empty-state h2')?.textContent?.trim()).toBe('No cards match “zzzz”.');
      expect(buttons(h)).toEqual(['Clear search']);
      [...el(h).querySelectorAll<HTMLButtonElement>('app-empty-state button')][0].click();
      await settle(h);
      expect(el(h).querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
      expect(path()).toBe(`/collection?${extra}`);
    }
    // Fits with a domain picked is a filter: the filters message and Clear all.
    TestBed.resetTestingModule();
    const h = await setup('/collection?q=zzzz&domain=Fury&domainMode=fits', data);
    expect(el(h).querySelector('app-empty-state h2')?.textContent?.trim()).toBe('No cards match these filters.');
    expect(buttons(h)).toEqual(['Clear all']);
  });

  it('SPEC-014 AC 12 / SEARCH-050, SEARCH-052: no match with filters, chips above, remove one, Clear all keeps "rush"', async () => {
    const fury = fixtureCard('Fury Bolt', { domains: ['Fury'], stats: { energy: 2 } });
    const rushCard = fixtureCard('Lightning Rush', { domains: ['Calm'], stats: { energy: 3 } });
    const h = await setup('/collection?q=rush&domain=Fury&energy=2', {
      catalog: catalogOf([fury, rushCard]),
      collection: ownAll([
        { card: fury, copies: [1] },
        { card: rushCard, copies: [1] },
      ]),
    });
    expect(el(h).querySelector('app-empty-state h2')?.textContent?.trim()).toBe('No cards match these filters.');
    expect(chips(h)).toEqual(['Remove filter: Fury', 'Remove filter: Energy 2']);
    const toolbar = el(h).querySelector('app-card-search')!;
    const empty = el(h).querySelector('app-empty-state')!;
    expect(toolbar.compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await removeChip(h, 'Energy 2');
    expect(chips(h)).toEqual(['Remove filter: Fury']);
    // Focus moves to the next chip, here the only one left (brief A4).
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove filter: Fury');

    [...el(h).querySelectorAll<HTMLButtonElement>('app-empty-state button')].find((b) => b.textContent?.includes('Clear all'))!.click();
    await settle(h);
    expect(chips(h)).toEqual([]);
    expect(el(h).querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('rush');
    expect(countLine(h)).toBe('Showing 1 of 2 cards');
    expect(path()).toBe('/collection?q=rush');
  });

  it('SPEC-014 AC 10 / SEARCH-011: "Include rules text" is under More, off by default; on shows a "Rules text" chip', async () => {
    const arc = fixtureCard('Ion Arc', { text: 'Deal 2 damage to a unit.' });
    const gust = fixtureCard('Gust');
    const h = await setup('/collection?q=damage', {
      catalog: catalogOf([arc, gust]),
      collection: ownAll([
        { card: arc, copies: [1] },
        { card: gust, copies: [1] },
      ]),
    });
    expect(el(h).querySelector('app-empty-state h2')?.textContent?.trim()).toBe('No cards match “damage”.');
    groupButton(h, 'more')!.click();
    await settle(h);
    const toggle = [...document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')].find((b) =>
      b.textContent?.includes('Include rules text'),
    )!;
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    toggle.click();
    await settle(h);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(chips(h)).toEqual(['Remove filter: Rules text']);
    expect(countLine(h)).toBe('Showing 1 of 2 cards');
    expect(path()).toBe('/collection?q=damage&rules=1');
  });

  it('SPEC-014 AC 3 / AC 3a: the Cost menu has an Energy and a Power row; 2, 3, 4 make one chip; Power 1 narrows with AND', async () => {
    const cards = [
      fixtureCard('A', { stats: { energy: 2, power: 1 } }),
      fixtureCard('B', { stats: { energy: 3, power: 0 } }),
      fixtureCard('C', { stats: { energy: 4, power: 1 } }),
      fixtureCard('D', { stats: { energy: 5, power: 1 } }),
    ];
    const h = await setup('/collection', {
      catalog: catalogOf(cards),
      collection: ownAll(cards.map((card) => ({ card, copies: [1] }))),
    });
    groupButton(h, 'cost')!.click();
    await settle(h);
    const panel = document.querySelector('.mat-mdc-menu-panel')!;
    const rows = [...panel.querySelectorAll('[role="group"]')].map((g) => g.getAttribute('aria-label'));
    expect(rows).toEqual(['Energy', 'Power']);
    for (const n of ['Energy 2', 'Energy 3', 'Energy 4']) {
      panel.querySelector<HTMLButtonElement>(`[aria-label="${n}"]`)!.click();
      await settle(h);
    }
    expect(chips(h)).toEqual(['Remove filter: Energy 2–4']);
    expect(countLine(h)).toBe('Showing 3 of 4 cards');
    const power1 = panel.querySelector<HTMLButtonElement>('[aria-label="Power 1"]')!;
    power1.click();
    await settle(h);
    expect(power1.getAttribute('aria-checked')).toBe('true');
    expect(countLine(h)).toBe('Showing 2 of 4 cards');
    expect(groupButton(h, 'cost')!.textContent).toContain('Cost4, 4 selected');
  });

  describe('SPEC-014 AC 11 / SEARCH-053: the phone Filters sheet applies on Show', () => {
    const cards: FixtureCard[] = [
      ...Array.from({ length: 12 }, (_, i) => fixtureCard(`Fury Unit ${i + 1}`, { domains: ['Fury'] })),
      ...Array.from({ length: 4 }, (_, i) => fixtureCard(`Fury Spell ${i + 1}`, { domains: ['Fury'], category: 'spell', type: 'Spell' })),
      ...Array.from({ length: 3 }, (_, i) => fixtureCard(`Calm Unit ${i + 1}`, { domains: ['Calm'] })),
    ];
    const data = (): Setup => ({
      catalog: catalogOf(cards),
      collection: ownAll(cards.map((card) => ({ card, copies: [1] }))),
      phone: true,
    });
    const sheet = () => document.querySelector('app-card-filters-sheet')!;
    const option = (section: string, label: string) =>
      [...sheet().querySelectorAll<HTMLButtonElement>(`[aria-labelledby="filters-sheet-${section}"] button.opt`)].find(
        (b) => b.textContent?.trim() === label,
      )!;
    const showButton = () => sheet().querySelector<HTMLButtonElement>('.footer .show')!;

    it('taps change only the pending query; "Show 12 cards" applies; Back keeps the old query; 0 is "No cards match"', async () => {
      const h = await setup('/collection', data());
      const filters = el(h).querySelector<HTMLButtonElement>('app-card-search .filters-button')!;
      expect(filters.getAttribute('aria-label')).toBe('Filters');
      expect(el(h).querySelector('app-card-search .filter-button')).toBeNull(); // no desktop group buttons
      filters.click();
      await settle(h);
      expect(sheet().querySelector('h2')?.textContent?.trim()).toBe('Filters');
      option('domain', 'Fury').click();
      option('cat', 'Unit').click();
      await settle(h);
      expect(countLine(h)).toBe('19 copies of 19 cards'); // the grid behind is unchanged
      expect(showButton().textContent?.trim()).toBe('Show 12 cards');
      showButton().click();
      await settle(h, 400);
      expect(document.querySelector('app-card-filters-sheet')).toBeNull();
      expect(countLine(h)).toBe('Showing 12 of 19 cards');
      expect(chips(h)).toEqual(['Remove filter: Fury', 'Remove filter: Unit']);
      expect(filters.getAttribute('aria-label')).toBe('Filters, 2 active');

      // Reopen, tap Calm, close by Back: the query is still Fury + Unit.
      filters.click();
      await settle(h);
      option('domain', 'Calm').click();
      await settle(h);
      expect(showButton().textContent?.trim()).toBe('Show 15 cards');
      const popped = new Promise<void>((r) => addEventListener('popstate', () => setTimeout(r, 0), { once: true }));
      history.back();
      await popped;
      await settle(h, 400);
      expect(document.querySelector('app-card-filters-sheet')).toBeNull();
      expect(chips(h)).toEqual(['Remove filter: Fury', 'Remove filter: Unit']);
      expect(countLine(h)).toBe('Showing 12 of 19 cards');
    });

    it('SEARCH-053 / SEARCH-038 the number counts the open place: a folder, "Excluded from decks" in it, and All cards as before', async () => {
      // Main binder: 2 Fury units, a Fury spell and a Calm unit; the first Fury unit is excluded from decks by a tag.
      const binder = [cards[0], cards[1], cards[12], cards[16]];
      const at = '2026-12-01T00:00:00.000Z';
      const tags: StoredTags = {
        schemaVersion: 3,
        updatedAt: at,
        tags: [{ id: 't1', label: 'Trade', key: 'trade', colour: null, excludeFromDecks: true, createdAt: at }],
        assignments: { [`p:${cards[0].printings[0].printingId}`]: ['t1'] },
      };
      for (const [url, before, show, after] of [
        [`/collection?in=${MAIN_BINDER}`, '4 copies of 4 cards', 'Show 3 cards', 'Showing 3 of 4 cards'],
        [`/collection?in=${MAIN_BINDER}&excluded=1`, 'Showing 1 of 4 cards', 'Show 1 card', 'Showing 1 of 4 cards'],
        ['/collection', '19 copies of 19 cards', 'Show 16 cards', 'Showing 16 of 19 cards'],
      ]) {
        TestBed.resetTestingModule();
        document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
        const h = await setup(url, { ...data(), binder, tags });
        expect(countLine(h)).toContain(before); // a folder's line goes on with "Used for decks"
        el(h).querySelector<HTMLButtonElement>('app-card-search .filters-button')!.click();
        await settle(h);
        option('domain', 'Fury').click();
        await settle(h);
        expect(showButton().textContent?.trim()).toBe(show);
        showButton().click();
        await settle(h, 400);
        expect(countLine(h)).toContain(after);
      }
    });

    it('a selection that leaves 0 reads "No cards match" and is aria-disabled; Show then does nothing', async () => {
      const h = await setup('/collection', data());
      el(h).querySelector<HTMLButtonElement>('app-card-search .filters-button')!.click();
      await settle(h);
      option('domain', 'Calm').click();
      option('cat', 'Spell').click();
      await settle(h);
      expect(showButton().textContent?.trim()).toBe('No cards match');
      expect(showButton().getAttribute('aria-disabled')).toBe('true');
      showButton().click();
      await settle(h, 400);
      expect(document.querySelector('app-card-filters-sheet')).not.toBeNull();
      expect(chips(h)).toEqual([]);
    });
  });
});
