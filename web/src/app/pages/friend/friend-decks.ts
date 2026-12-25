import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, type ElementRef, computed, inject, input, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import type { BanListFile, CollectionCatalogView, FormatName } from '../../core/decks';
import type { LegalityData } from '../../core/legality/types';
import { PHONE } from '../../shared/card-sheet/card-sheet';
import { buildDeckList, deckCountLine, hiddenLockedCount, isFiltered, queryDecks, type DeckListModel } from '../../shared/deck/deck-list';
import { DeckTile } from '../../shared/deck/deck-tile';
import { DECK_FILTER_TEXT, DeckToolbar, type DeckQueryChange } from '../../shared/deck/deck-toolbar';
import { EmptyState } from '../../shared/empty-state';
import { FRIEND_DECK_QUERY, FRIEND_DECK_SORTS, withoutHiddenVerdicts } from '../../shared/friends/friend-queries';
import { FRIEND_TEXT, hiddenCardsText, legalityNotShownText, type FriendStores, type FriendView } from '../../shared/friends/friend-view';
import { AddressState } from '../../shared/search/address-state';
import { showListFromTop } from '../../shared/search/sticky-bar';
import type { StoredPrintingCodes, StoredTags } from '../../shared/storage/records';
import { showFriendCount } from './friend-header';

const EMPTY_TAGS: StoredTags = { schemaVersion: 3, updatedAt: '', tags: [], assignments: {} };
const EMPTY_CODES: StoredPrintingCodes = { schemaVersion: 1, updatedAt: '', codes: {} };
const STANDARD: FormatName = { id: 'standard', name: 'Standard' };

export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * FRND-052 (RJ-approved §11.6): the friend's decks with the friend's own completion. The view's records go through the
 * owner's `buildDeckList`; the folders record is marked migrated, so each deck's "available" is what it holds (OWN-140),
 * never the viewer's collection. null while the card data isn't loaded.
 */
export function friendDeckList(
  stores: FriendStores,
  catalog: CollectionCatalogView | null,
  banData: BanListFile | null,
  legality: LegalityData | null,
): DeckListModel | null {
  if (!catalog) return null;
  return buildDeckList({
    decks: stores.decks,
    locks: stores.locks.locks,
    folders: stores.folders,
    collection: { collection: stores.collection, tags: EMPTY_TAGS, printingCodes: EMPTY_CODES },
    catalog,
    banData,
    legalityData: legality,
    today: localToday(),
    format: STANDARD,
  });
}

/**
 * SPEC-018 FRND-052, FRND-053, FRND-058 (H-860; Brief H-830 §5.3): a friend's decks, read-only. The Decks-list tile
 * (`app-deck-tile`) links to `/friends/:uid/decks/:deckId`, shows the friend's own completion, the lock badge and
 * "N cards hidden"; no source or "Updated" line (FRND-057), no Add deck and no menu. Hidden decks leave no trace.
 * FRND-058 (b), (d), (f) (H-1880, H-1881): your own Decks' toolbar and no-match block over the friend's own copies,
 * without Source and "Date added"; the query is in the address only, never in your saved settings.
 */
@Component({
  selector: 'app-friend-decks',
  imports: [DeckTile, DeckToolbar, EmptyState],
  template: `
    @if (view().decks.length === 0) {
      <app-empty-state [heading]="text.noDecks(name())" />
    } @else if (!model()) {
      <p class="muted" role="status">Loading…</p>
    } @else {
      <div #top></div>
      <app-deck-toolbar
        [query]="query()"
        [change]="change"
        [entries]="all()"
        [formatName]="formatName"
        [phone]="phone()"
        [noMatch]="entries().length === 0"
        [sorts]="sorts"
        [showSource]="false"
      />
      @if (entries().length === 0) {
        <!-- FRND-058 (f) / OWN-008: the block of your own Decks; the toolbar and its chips stay above it. -->
        <app-empty-state [heading]="filterText.noMatch">
          <button type="button" class="button" (click)="toolbar()?.clearAll()">{{ filterText.clearFilters }}</button>
          @if (hiddenLocked() > 0) {
            <button type="button" class="button button--outlined" (click)="toolbar()?.showLocked()">{{ filterText.showLocked }}</button>
          }
        </app-empty-state>
      } @else {
        <ul class="deck-grid" role="list" aria-describedby="count-line">
          @for (e of entries(); track e.deck.id; let i = $index) {
            <li>
              <app-deck-tile
                [summary]="e.summary"
                [link]="['/friends', uid(), 'decks', e.deck.id]"
                [hiddenCardsLine]="hiddenLine(e.deck.id)"
                [legalityNote]="legalityNote(e.deck.id)"
                [eager]="i < 4"
                friend
              />
            </li>
          }
        </ul>
      }
    }
  `,
  styleUrl: './friend-sections.scss',
})
export class FriendDecks {
  readonly view = input.required<FriendView>();
  readonly stores = input.required<FriendStores>();
  readonly catalog = input<CollectionCatalogView | null>(null);
  readonly banData = input<BanListFile | null>(null);
  readonly legality = input<LegalityData | null>(null);
  readonly uid = input.required<string>();
  readonly name = input.required<string>();

  protected readonly text = FRIEND_TEXT;
  protected readonly filterText = DECK_FILTER_TEXT;
  protected readonly formatName = STANDARD.name;
  protected readonly sorts = FRIEND_DECK_SORTS;
  protected readonly phone = toSignal(inject(BreakpointObserver).observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly toolbar = viewChild(DeckToolbar);
  private readonly top = viewChild<ElementRef<HTMLElement>>('top');
  private readonly address = new AddressState(this.uid, FRIEND_DECK_QUERY);
  protected readonly query = computed(() => this.address.value());
  protected readonly change: DeckQueryChange = (q) => {
    this.address.update(q);
    showListFromTop(this.top());
    return Promise.resolve(false);
  };
  protected readonly model = computed(() => friendDeckList(this.stores(), this.catalog(), this.banData(), this.legality()));
  /** Every deck the friend shows, as the filters see them. */
  protected readonly all = computed(() => withoutHiddenVerdicts(this.model()?.entries ?? [], (id) => this.hidden().get(id) ?? 0));
  protected readonly entries = computed(() => queryDecks(this.all(), this.query()));
  /** OWN-105 (d): "Ready to build" hid locked complete decks. */
  protected readonly hiddenLocked = computed(() => hiddenLockedCount(this.all(), this.query()));
  private readonly countLine = computed(() => deckCountLine(this.entries().length, this.all().length, isFiltered(this.query())));
  private readonly hidden = computed(() => new Map(this.view().decks.map((d) => [d.id, d.hiddenCount] as const)));

  constructor() {
    showFriendCount(() => (this.all().length > 0 ? { section: 'decks', id: 'count-line', text: this.countLine() } : null));
  }

  /** FRND-053 (b): replaces the legality verdict when the deck lists hidden cards. */
  protected legalityNote(deckId: string): string | null {
    return legalityNotShownText(this.hidden().get(deckId) ?? 0);
  }

  protected hiddenLine(deckId: string): string | null {
    return hiddenCardsText(this.hidden().get(deckId) ?? 0);
  }
}
