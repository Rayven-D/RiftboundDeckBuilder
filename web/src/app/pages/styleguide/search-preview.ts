import { displayName } from '../../core/cards/display-names';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PHONE } from '../../shared/card-sheet/card-sheet';
import { nameKey } from '../../core/cards/name-key';
import { CardSearchBar, SearchSort } from '../../shared/search/card-search-bar';
import {
  CardFilters,
  CardSearchInput,
  SearchItem,
  buildGroups,
  cardCountLine,
  catalogItems,
  emptyFilters,
  matchItems,
} from '../../shared/search/card-search';
import { FixtureCard, catalogOf, fixtureCard } from '../../shared/search/search-fixtures';

/**
 * Sample cards that fill every filter group of the shared search (H-744): domains, Energy, Power, Might, rarity, set,
 * keywords, Champion Unit, Signature, Preview, champion tag, variant, artist, card tag, printed type. Names and values
 * are invented (SEARCH-007); a value with a comma is in on purpose ("Fury, Fire" keyword).
 */
const SAMPLE_CARDS: readonly FixtureCard[] = [
  fixtureCard(
    'Sample Duelist',
    { domains: ['Fury'], category: 'unit', type: 'Unit', isChampionUnit: true, championTag: 'Duelist', isSignature: false, isPreview: false, keywords: ['Quick Attack', 'Fury, Fire'], tags: ['Sample tag'], stats: { energy: 3, power: 1, might: 4 } },
    [{ set: 'OGN', number: '001', rarity: 'Epic', variant: 'base', artist: 'A. Painter' }, { set: 'OGN', number: '001a', rarity: 'Epic', variant: 'showcase', artist: 'B. Painter' }],
  ),
  fixtureCard(
    'Sample Mystic',
    { domains: ['Calm', 'Mind'], category: 'unit', type: 'Unit', isChampionUnit: false, isSignature: true, isPreview: false, keywords: ['Shield'], stats: { energy: 5, power: 2, might: 3 } },
    [{ set: 'SFD', number: '010', rarity: 'Rare', variant: 'alt-art', artist: 'C. Painter' }],
  ),
  fixtureCard(
    'Sample Bolt',
    { domains: ['Fury'], category: 'spell', type: 'Spell', isChampionUnit: false, isSignature: false, isPreview: true, keywords: ['Fury, Fire', 'Hidden'], stats: { energy: 8, power: 0, might: null } },
    [{ set: 'SFD', number: '021', rarity: 'Common', variant: 'promo', artist: 'A. Painter' }],
  ),
  fixtureCard(
    'Sample Relic',
    { domains: [], category: 'gear', type: 'Gear', isChampionUnit: false, isSignature: false, isPreview: false, keywords: [], stats: { energy: 1, power: null, might: 2 } },
    [{ set: 'OGN', number: '150', rarity: 'Uncommon', variant: 'overnumbered', artist: null }],
  ),
];

const SORTS: readonly SearchSort[] = [
  { value: 'name', label: 'Name' },
  { value: 'energy', label: 'Energy' },
];

/**
 * `app-card-search` on sample data with every group filled ([[Collection Components]]): the real bar and the real match
 * functions, the result names listed under it. Nothing is read from or written to the browser's stores.
 */
@Component({
  selector: 'app-styleguide-search',
  imports: [CardSearchBar],
  template: `
    <section class="sg-search" aria-labelledby="sg-search-title">
      <h2 id="sg-search-title" class="zone">Card search: every group filled</h2>
      <app-card-search
        [(text)]="text"
        [(filters)]="filters"
        [groups]="groups"
        [sorts]="sorts"
        [(sort)]="sort"
        [countText]="countText()"
        [countMatches]="countMatches"
        countId="sg-search-count"
        [phone]="phone()"
      />
      <ul class="sg-results" aria-label="Sample results">
        @for (r of results(); track r) {
          <li>{{ r }}</li>
        }
      </ul>
    </section>
  `,
  styles: `
    .sg-search {
      margin-top: 2rem;
    }
    .sg-results {
      margin: 0.75rem 0 0;
      padding-left: 1.25rem;
      color: var(--color-text-muted);
    }
  `,
})
export class StyleguideSearch {
  protected readonly sorts = SORTS;
  protected readonly text = signal('');
  protected readonly filters = signal<CardFilters>(emptyFilters());
  protected readonly sort = signal('name');
  /** Phones get the Filters sheet, as on every page host (SEARCH-053); lets H-975 check the sheet's number buttons. */
  protected readonly phone = toSignal(inject(BreakpointObserver).observe(PHONE).pipe(map((s) => s.matches)), {
    initialValue: false,
  });

  private readonly items: readonly SearchItem[] = catalogItems(catalogOf(SAMPLE_CARDS), 'wishlist');
  private readonly input: CardSearchInput = {
    host: 'wishlist', // the host with the most groups (Owned, Variant, Artist included)
    items: this.items,
    sets: catalogOf(SAMPLE_CARDS).sets,
    ownedQuantity: (key) => (key === nameKey('Sample Duelist') ? 2 : 0),
    banStatus: (key) => (key === nameKey('Sample Bolt') ? 'banned' : 'not-banned'),
  };
  protected readonly groups = buildGroups(this.input);

  private readonly ids = (text: string, f: CardFilters): string[] => matchItems(this.input, this.groups, { ...f, text });
  protected readonly results = computed(() => {
    const names = new Map(this.items.map((i) => [i.id, displayName(i.card)]));
    const rows = this.ids(this.text(), this.filters()).map((id) => names.get(id) ?? id);
    return this.sort() === 'name' ? rows.sort() : rows;
  });
  protected readonly countText = computed(() =>
    cardCountLine(this.results().length, this.items.length, this.text().trim() !== '' || this.results().length !== this.items.length),
  );
  protected readonly countMatches = (f: CardFilters): number => this.ids(this.text(), f).length;
}
