import { Component, computed, input, signal } from '@angular/core';
import type { BanListFile, CollectionCatalogView, FormatName } from '../../core/decks';
import type { LegalityData } from '../../core/legality/types';
import { buildDeckList, foldName, type DeckListModel } from '../../shared/deck/deck-list';
import { DeckTile } from '../../shared/deck/deck-tile';
import { EmptyState } from '../../shared/empty-state';
import { FRIEND_TEXT, hiddenCardsText, legalityNotShownText, type FriendStores, type FriendView } from '../../shared/friends/friend-view';
import type { StoredPrintingCodes, StoredTags } from '../../shared/storage/records';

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
 */
@Component({
  selector: 'app-friend-decks',
  imports: [DeckTile, EmptyState],
  template: `
    @if (view().decks.length === 0) {
      <app-empty-state [message]="text.noDecks(name())" />
    } @else if (!model()) {
      <p class="muted" role="status">Loading card data…</p>
    } @else {
      <div class="toolbar">
        <label class="search">
          <span class="visually-hidden">Search decks</span>
          <input type="search" placeholder="Search decks" [value]="query()" (input)="query.set($any($event.target).value)" />
        </label>
      </div>
      <p class="count-line" role="status">{{ countLine() }}</p>
      <ul class="deck-grid">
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
  protected readonly query = signal('');
  protected readonly model = computed(() => friendDeckList(this.stores(), this.catalog(), this.banData(), this.legality()));
  protected readonly entries = computed(() => {
    const q = foldName(this.query().trim());
    const all = this.model()?.entries ?? [];
    return q ? all.filter((e) => foldName(e.deck.name).includes(q)) : all;
  });
  protected readonly countLine = computed(() => {
    const n = this.entries().length;
    return `${n} ${n === 1 ? 'deck' : 'decks'}`;
  });
  private readonly hidden = computed(() => new Map(this.view().decks.map((d) => [d.id, d.hiddenCount] as const)));

  /** FRND-053 (b): replaces the legality verdict when the deck lists hidden cards. */
  protected legalityNote(deckId: string): string | null {
    return legalityNotShownText(this.hidden().get(deckId) ?? 0);
  }

  protected hiddenLine(deckId: string): string | null {
    return hiddenCardsText(this.hidden().get(deckId) ?? 0);
  }
}
