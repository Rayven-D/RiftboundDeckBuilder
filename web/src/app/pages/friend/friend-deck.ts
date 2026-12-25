import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import type { BanListFile, CollectionCatalogView, OwnershipCard } from '../../core/decks';
import { computeDeckStats, statsShowable } from '../../core/decks/deck-stats';
import { FriendViews } from '../../core/friends/friend-view.service';
import { DECK_SAVE_TEXT, NEW_DECK_ID } from '../../core/import/deck-import';
import type { LegalityData } from '../../core/legality/types';
import { AppStores } from '../../core/storage/app-stores';
import { DeckStoreError } from '../../core/storage/local-stores';
import { SyncService } from '../../core/sync/sync.service';
import { BackLink } from '../../shared/back-link';
import { DESKTOP, DeckBody } from '../../shared/deck-detail/deck-body';
import { DeckCardContent } from '../../shared/deck-detail/deck-card-content';
import { DeckMissing } from '../../shared/deck-detail/deck-missing';
import { DeckSkeleton } from '../../shared/deck-detail/deck-skeleton';
import { findCard, fullArtUrl, headerSummary, neighbourId, ownershipMeter } from '../../shared/deck-detail/detail-view';
import {
  DECK_CARD_DIALOG_TITLE_ID,
  DeckCardDialog,
  type DeckCardDialogData,
  type DeckCardDialogResult,
} from '../../shared/deck-detail/deck-card-dialog';
import { PHONE as SHEET_PHONE, cardDialogConfig } from '../../shared/card-sheet/card-sheet';
import { DeckStatsCompact, openDeckStats } from '../../shared/deck-stats/deck-stats-compact';
import { FillNotices } from '../../shared/deck/fill-notices';
import { LockBadge } from '../../shared/deck/lock-badge';
import { EmptyState } from '../../shared/empty-state';
import {
  FRIEND_TEXT,
  TRADE_NEW_PATH,
  addedToMyDecksText,
  deckFromFriend,
  deckListCopiedText,
  friendDeckListText,
  hiddenCardsText,
  legalityNotShownText,
  tradeQuery,
  type FriendStores,
  type FriendView,
} from '../../shared/friends/friend-view';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { noticeOptions } from '../../shared/sync/notice';
import { ReadOnlyAreaError } from '../../shared/sync/tracked-stores';
import { headingAfterBanner } from '../../shared/trades/focus-heading';
import { friendDeckList } from './friend-decks';

/** As your own deck page: Trade is full width under the copies lines. */
const PHONE = '(max-width: 39.99rem)';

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
 * SPEC-018 FRND-073 (H-1886; Brief H-1883 §4), FRND-052, FRND-053, FRND-059, FRND-070: a friend's deck, read-only, in the
 * layout of your own Deck detail: the same header band, then the shared `app-deck-body`. Every number is the friend's own
 * held copies from the friend view; nothing of the viewer's collection shows, and a deck with hidden cards shows
 * "N cards hidden" and no legality verdict. The page around it projects its banners, shown above the section bar.
 */
@Component({
  selector: 'app-friend-deck',
  imports: [
    BackLink,
    DeckBody,
    DeckCardContent,
    DeckMissing,
    DeckSkeleton,
    DeckStatsCompact,
    EmptyState,
    Icon,
    LockBadge,
    MatDivider,
    MatIconButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MetaChip,
    RouterLink,
  ],
  templateUrl: './friend-deck.html',
  styleUrl: './friend-deck.scss',
})
export class FriendDeck {
  /** null while the friend's view loads (the placeholders show). */
  readonly view = input.required<FriendView | null>();
  readonly stores = input.required<FriendStores | null>();
  readonly catalog = input<CollectionCatalogView | null>(null);
  readonly banData = input<BanListFile | null>(null);
  readonly legality = input<LegalityData | null>(null);
  readonly uid = input.required<string>();
  /** null while no one knows it (the back link reads "Decks"). */
  readonly name = input.required<string | null>();
  readonly deckId = input.required<string>();

  protected readonly sync = inject(SyncService);
  private readonly views = inject(FriendViews);
  private readonly app = inject(AppStores);
  private readonly newId = inject(NEW_DECK_ID);
  private readonly fillNotices = inject(FillNotices);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly text = FRIEND_TEXT;
  protected readonly tradeNew = TRADE_NEW_PATH;
  protected readonly statsShowable = statsShowable;
  protected readonly status = signal('');
  protected readonly adding = signal(false);
  protected readonly isPhone = toSignal(this.breakpoints.observe(PHONE).pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly isDesktop = toSignal(this.breakpoints.observe(DESKTOP).pipe(map((s) => s.matches)), { initialValue: true });

  protected readonly deck = computed(() => this.view()?.decks.find((d) => d.id === this.deckId()) ?? null);
  /** FRND-073 (f): the view is here and the deck isn't in it. */
  protected readonly gone = computed(() => this.view() !== null && this.deck() === null);
  private readonly entry = computed(() => {
    const stores = this.stores();
    if (!stores) return null;
    const model = friendDeckList(stores, this.catalog(), this.banData(), this.legality());
    return model?.entries.find((e) => e.deck.id === this.deckId()) ?? null;
  });
  /** The deck once the view and the card data are both here. */
  protected readonly shown = computed(() => {
    const deck = this.deck();
    const entry = this.entry();
    return deck && entry ? { deck, entry } : null;
  });
  protected readonly header = computed(() => {
    const e = this.entry();
    return e ? headerSummary(e.view) : null;
  });
  protected readonly meter = computed(() => {
    const e = this.entry();
    return e ? ownershipMeter(e.view) : null;
  });
  /** From the visible cards only, as the view sends them. */
  protected readonly deckStats = computed(() => {
    const e = this.entry();
    const c = this.catalog();
    return e && c ? computeDeckStats(e.deck, c.cards) : null;
  });
  protected readonly legalityNote = computed(() => legalityNotShownText(this.deck()?.hiddenCount ?? 0));
  protected readonly hiddenLine = computed(() => hiddenCardsText(this.deck()?.hiddenCount ?? 0));
  protected readonly tradeWith = computed(() => tradeQuery(this.uid()));
  protected readonly refreshing = computed(() => this.views.state(this.uid())().loading);

  constructor() {
    // A Refresh can end with "No longer shared.": the control that had focus is gone, so focus goes to that h1.
    headingAfterBanner('app-friend-deck', () => !this.gone());
  }

  protected fullUrl(card: OwnershipCard): string | null {
    return fullArtUrl(card, this.catalog());
  }

  protected openStats(): void {
    openDeckStats(this.dialog, this.deckStats);
  }

  /** FRND-069: fetches the friend's view again; the page keeps what it shows until the answer. */
  protected refresh(): void {
    if (!this.sync.online() || this.refreshing()) return;
    void this.views.open(this.uid(), true);
  }

  /**
   * FRND-071: the read-only card details of a card in the friend's deck (below 64rem, the deck card dialog in
   * friend mode, the bottom sheet on phones), Previous / Next through the deck in section order. Reads only the view the page holds.
   */
  protected openCard(id: string): void {
    const view = () => this.entry()?.view ?? null;
    const data: DeckCardDialogData = {
      cardId: id,
      friend: true,
      card: (cid) => {
        const v = view();
        return v ? findCard(v, cid) : null;
      },
      fullUrl: (c) => this.fullUrl(c),
      neighbour: (cid, step) => {
        const v = view();
        return v ? neighbourId(v, cid, step) : null;
      },
      locked: () => false,
      ownershipAvailable: () => true,
    };
    const ref = this.dialog.open<DeckCardDialog, DeckCardDialogData, DeckCardDialogResult>(DeckCardDialog, {
      data,
      ariaLabelledBy: DECK_CARD_DIALOG_TITLE_ID,
      restoreFocus: false,
      ...cardDialogConfig(this.breakpoints.isMatched(SHEET_PHONE), {
        width: 'min(44rem, calc(100vw - 2 * var(--content-gutter)))',
        maxHeight: 'min(90svh, 52rem)',
      }),
    });
    // FRND-071 (b): focus returns to the tile of the card last shown.
    ref.afterClosed().subscribe((r) => {
      const target = r?.cardId ?? ref.componentInstance?.cardId() ?? id;
      const el =
        this.host.querySelector<HTMLElement>(`[data-card="${CSS.escape(target)}"]`) ??
        this.host.querySelector<HTMLElement>(`[data-card="${CSS.escape(id)}"]`);
      el?.scrollIntoView?.({ block: 'nearest' });
      el?.focus();
    });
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
    const deck = deckFromFriend(d, this.name() ?? FRIEND_TEXT.unknownName, this.newId(), new Date().toISOString(), this.catalog());
    try {
      await this.app.stores.decks.create(deck);
    } catch (err) {
      this.snackBar.open(addFailedText(err), 'OK', noticeOptions('error'));
      this.adding.set(false);
      return;
    }
    try {
      const open = { label: 'Open', run: () => void this.router.navigate(['/decks', deck.id]) };
      await this.fillNotices.afterWrite(deck.id, addedToMyDecksText(d.hiddenCount), open, { copiesWord: true });
      this.app.majorAction(); // DECK-148 (h): synced at once like a Duplicate (SYNC-126 (a))
    } finally {
      this.adding.set(false);
    }
  }
}
