import { Component, computed, inject, input, signal } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import type { BanListFile, CollectionCatalogView } from '../../core/decks';
import { DECK_SAVE_TEXT, NEW_DECK_ID } from '../../core/import/deck-import';
import type { LegalityData } from '../../core/legality/types';
import { AppStores } from '../../core/storage/app-stores';
import { DeckStoreError } from '../../core/storage/local-stores';
import { SyncService } from '../../core/sync/sync.service';
import { BackLink } from '../../shared/back-link';
import { ZONE_LABEL, banText, headerSummary } from '../../shared/deck-detail/detail-view';
import { CardTile } from '../../shared/deck/card-tile';
import { FillNotices } from '../../shared/deck/fill-notices';
import { LockBadge } from '../../shared/deck/lock-badge';
import { EmptyState } from '../../shared/empty-state';
import {
  FRIEND_TEXT,
  addedToMyDecksText,
  deckFromFriend,
  deckListCopiedText,
  friendDeckListText,
  hiddenCardsText,
  legalityNotShownText,
  type FriendStores,
  type FriendView,
} from '../../shared/friends/friend-view';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { noticeOptions } from '../../shared/sync/notice';
import { ReadOnlyAreaError } from '../../shared/sync/tracked-stores';
import { friendDeckList } from './friend-decks';

/** DECK-148 (f) / FRND-070 (f): a failed write's message (the DECK-092 / DECK-093 table; nothing is created). */
function addFailedText(err: unknown): string {
  if (err instanceof DeckStoreError) {
    if (err.code === 'DECK_LIMIT') return DECK_SAVE_TEXT.limit;
    if (err.code === 'STORAGE_FULL') return DECK_SAVE_TEXT.storageFull;
    if (err.code === 'DECK_TOO_LARGE') return DECK_SAVE_TEXT.tooLarge;
  }
  if (err instanceof ReadOnlyAreaError) return err.message;
  return DECK_SAVE_TEXT.failed;
}

/**
 * SPEC-018 FRND-052, FRND-053, FRND-058, FRND-059, FRND-070 (H-860; Brief H-830 §5.4): a friend's deck, read-only.
 * The header shows the deck's name, format, the lock badge, the friend's own copies line and "N cards hidden"; the
 * zones show `app-card-tile` with the friend's held copies (full / darkened / partial fill) and ban labels. No Edit
 * cards, lock toggle, Fill or Add to wishlist. More actions holds Copy deck list then Add to my decks (DECK-148).
 */
@Component({
  selector: 'app-friend-deck',
  imports: [BackLink, CardTile, EmptyState, Icon, MetaChip, LockBadge, MatIconButton, MatMenu, MatMenuItem, MatMenuTrigger],
  template: `
    <app-back-link [to]="['/friends', uid(), 'decks']" [label]="text.decksBack(name())" />
    @if (!deck()) {
      <app-empty-state [heading]="text.deckGone" [message]="text.deckGoneLine(name())" />
    } @else if (!entry()) {
      <p class="muted" role="status">Loading card data…</p>
    } @else {
      @let d = deck()!;
      @let e = entry()!;
      <section class="deck-head" aria-labelledby="friend-deck-name">
        <div class="deck-title-row">
          <h2 id="friend-deck-name" class="deck-name">{{ d.name }}</h2>
          <button matIconButton type="button" class="more" [matMenuTriggerFor]="deckMenu" [attr.aria-label]="text.moreActions">
            <app-icon name="more_vert" />
          </button>
          <mat-menu #deckMenu="matMenu" xPosition="before">
            <!-- FRND-059 (a): Copy deck list, then Add to my decks (RJ §11.25). -->
            <button mat-menu-item type="button" (click)="copyList()">
              <app-icon name="content_copy" class="menu-icon" />{{ text.copyDeckList }}
            </button>
            <button
              mat-menu-item
              type="button"
              [attr.aria-disabled]="!sync.online() || adding() ? 'true' : null"
              [attr.aria-describedby]="sync.online() ? null : 'add-offline'"
              [attr.aria-busy]="adding() ? 'true' : null"
              (click)="addToMine()"
            >
              <app-icon name="library_add" class="menu-icon" />{{ text.addToMyDecks }}
              @if (!sync.online()) {
                <span id="add-offline" class="menu-note">{{ text.offline }}</span>
              }
            </button>
          </mat-menu>
        </div>
        <p class="deck-meta">
          <span>{{ legalityNote() ?? (e.summary.legalityShown ? e.summary.legalityLabel : formatName(d.format)) }}</span>
          <app-lock-badge [label]="e.summary.lockBadge" />
        </p>
        <!-- OWN-101 (d) / OWN-170 (H-1212): the percentage is a chip (aria-hidden; the hidden ", 51 percent" speaks it). -->
        <p class="deck-copies chip-row">{{ header().copies }}@if (header().percent !== null) {<app-meta-chip [text]="header().percent + '%'" [lead]="false" aria-hidden="true" /><span class="visually-hidden sr-zero">, {{ header().percent }} percent</span>}</p>
        @if (hiddenLine(); as hidden) {
          <!-- FRND-053: under the copies line; the hidden cards' names are never sent. -->
          <p class="hidden-cards"><app-icon name="visibility_off" />{{ hidden }}</p>
        }
      </section>
      @for (s of e.view.sections; track s.zone) {
        @if (s.cards.length > 0) {
          <section class="zone" [attr.aria-labelledby]="'zone-' + s.zone">
            <h3 class="zone-heading" [id]="'zone-' + s.zone">{{ zoneLabel[s.zone] }} <span class="zone-count">{{ s.allocated }} / {{ s.required }}</span></h3>
            <ul class="card-grid">
              @for (c of s.cards; track c.cardKey) {
                <li>
                  <app-card-tile
                    [name]="c.name"
                    [zone]="zoneLabel[s.zone]"
                    [owned]="c.allocated"
                    [required]="c.required"
                    [imageUrl]="c.imageUrl"
                    [banLabel]="ban(c.banStatus)"
                  />
                </li>
              }
            </ul>
          </section>
        }
      }
    }
  `,
  styleUrl: './friend-sections.scss',
})
export class FriendDeck {
  readonly view = input.required<FriendView>();
  readonly stores = input.required<FriendStores>();
  readonly catalog = input<CollectionCatalogView | null>(null);
  readonly banData = input<BanListFile | null>(null);
  readonly legality = input<LegalityData | null>(null);
  readonly uid = input.required<string>();
  readonly name = input.required<string>();
  readonly deckId = input.required<string>();

  protected readonly sync = inject(SyncService);
  private readonly app = inject(AppStores);
  private readonly newId = inject(NEW_DECK_ID);
  private readonly fillNotices = inject(FillNotices);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  protected readonly text = FRIEND_TEXT;
  protected readonly zoneLabel = ZONE_LABEL;
  protected readonly adding = signal(false);
  protected readonly deck = computed(() => this.view().decks.find((d) => d.id === this.deckId()) ?? null);
  private readonly model = computed(() => friendDeckList(this.stores(), this.catalog(), this.banData(), this.legality()));
  protected readonly entry = computed(() => this.model()?.entries.find((e) => e.deck.id === this.deckId()) ?? null);
  protected readonly header = computed(() => headerSummary(this.entry()!.view));
  protected readonly legalityNote = computed(() => legalityNotShownText(this.deck()?.hiddenCount ?? 0));
  protected readonly hiddenLine = computed(() => hiddenCardsText(this.deck()?.hiddenCount ?? 0));

  protected formatName(f: string): string {
    return f === '2v2' ? '2v2' : 'Standard';
  }

  protected ban(b: Parameters<typeof banText>[0]): string | null {
    return b.status === 'unknown' ? null : banText(b);
  }

  /** FRND-059: the DECK-085 text of the visible cards, from the cached view (no call, nothing written). */
  protected async copyList(): Promise<void> {
    const d = this.deck();
    if (!d) return;
    try {
      await navigator.clipboard.writeText(friendDeckListText(d, this.catalog()));
      this.snackBar.open(deckListCopiedText(d.hiddenCount), undefined, { ...noticeOptions('success'), duration: 6000 });
    } catch {
      this.snackBar.open("Couldn't copy. Select the list and copy it yourself.", 'OK', noticeOptions('error'));
    }
  }

  /**
   * FRND-070 / DECK-148: a new deck of the viewer's own with the visible cards; no confirmation; one press at a time;
   * offline `aria-disabled`. The notice offers Open; auto-fill's copy sentences and Undo follow (COPY-035).
   */
  protected async addToMine(): Promise<void> {
    const d = this.deck();
    if (!d || this.adding() || !this.sync.online()) return;
    this.adding.set(true);
    const deck = deckFromFriend(d, this.name(), this.newId(), new Date().toISOString(), this.catalog());
    try {
      await this.app.stores.decks.create(deck);
    } catch (err) {
      this.snackBar.open(addFailedText(err), 'OK', noticeOptions('error'));
      this.adding.set(false);
      return;
    }
    try {
      const open = { label: 'Open', run: () => void this.router.navigate(['/decks', deck.id]) };
      await this.fillNotices.afterWrite(deck.id, addedToMyDecksText(d.hiddenCount), open);
      this.app.majorAction(); // DECK-148 (h): synced at once like a Duplicate (SYNC-126 (a))
    } finally {
      this.adding.set(false);
    }
  }
}
