import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, Injector, computed, effect, inject, signal, untracked } from '@angular/core';
import { PriceAttribution } from '../../shared/prices/card-price';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import { pageTitle } from '../../core/page-title';
import type { BanListFile, CollectionCatalogView } from '../../core/decks';
import type { LegalityData } from '../../core/legality/types';
import { FriendViews, isEmptyState } from '../../core/friends/friend-view.service';
import { FriendsService } from '../../core/friends/friends.service';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { SignInPanel } from '../../core/sync/sign-in-panel';
import { SyncService } from '../../core/sync/sync.service';
import { usernameInitial } from '../../shared/account/username';
import { BackLink } from '../../shared/back-link';
import { Banner } from '../../shared/banner';
import { openConfirmDialog } from '../../shared/dialog/confirm-dialog';
import { EmptyState } from '../../shared/empty-state';
import {
  FRIEND_TEXT,
  TRADE_NEW_PATH,
  friendViewToStores,
  tradeQuery,
  type FriendSection,
} from '../../shared/friends/friend-view';
import { FRIENDS_TEXT } from '../../shared/friends/friends';
import { Icon } from '../../shared/icon';
import { keepingFocus } from '../../shared/keep-focus';
import { MetaChip } from '../../shared/meta-chip';
import { noticeOptions } from '../../shared/sync/notice';
import { type TabLink, TabLinks } from '../../shared/tab-links';
import { headingAfterBanner } from '../../shared/trades/focus-heading';
import { FriendCollection } from './friend-collection';
import { FriendDeck } from './friend-deck';
import { FriendDecks } from './friend-decks';
import { FriendHeader } from './friend-header';
import { FriendSkeleton } from './friend-skeleton';
import { FriendWishlist } from './friend-wishlist';

/**
 * SPEC-018 FRND-001, FRND-025, FRND-058, FRND-064, FRND-067…069 (H-860; layout Brief H-830 §5): a friend's read-only
 * space at `/friends/:uid/collection`, `/decks`, `/decks/:deckId` and `/wishlist`. Gated like Collection (signed out:
 * the heading and the sign-in panel); with no username the FRND-004 panel. One `getFriendView` call per friend per
 * session (FRND-068, `FriendViews`); every section reads that one view. The compact header (H-1885, brief H-1883 §2):
 * Back to Friends; the friend's name (h1) with Refresh, Trade with {name} (SPEC-019) and ⋮ (Refresh, Remove friend) on
 * one row; the open section's count line with "Read-only"; the section links. A deck page has its own header (FRND-073).
 */
@Component({
  selector: 'app-friend-space',
  providers: [FriendHeader],
  imports: [
    BackLink,
    Banner,
    EmptyState,
    FriendCollection,
    FriendDeck,
    FriendDecks,
    FriendSkeleton,
    FriendWishlist,
    Icon,
    MetaChip,
    MatButton,
    MatIconButton,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    NgTemplateOutlet,
    PriceAttribution,
    RouterLink,
    SignInPanel,
    TabLinks,
  ],
  templateUrl: './friend-space.html',
  styleUrl: './friend-space.scss',
})
export class FriendSpacePage {
  protected readonly gate = inject(SignInGate);
  protected readonly sync = inject(SyncService);
  private readonly friends = inject(FriendsService);
  private readonly views = inject(FriendViews);
  private readonly cardData = inject(CardData);
  private readonly injector = inject(Injector);
  private readonly title = inject(Title);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly text = FRIEND_TEXT;
  protected readonly friendsText = FRIENDS_TEXT;
  protected readonly tradeNew = TRADE_NEW_PATH;

  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  private readonly data = toSignal(this.route.data.pipe(map((d) => d['friendSection'] as FriendSection | undefined)));
  protected readonly uid = computed(() => this.params().get('uid') ?? '');
  protected readonly deckId = computed(() => this.params().get('deckId'));
  protected readonly section = computed<FriendSection>(() => this.data() ?? 'collection');
  /** FRND-001: Collection, Decks, Wishlist. */
  protected readonly tabs = computed((): TabLink[] =>
    (['collection', 'decks', 'wishlist'] as const).map((s) => ({
      label: FRIEND_TEXT[s],
      link: ['/friends', this.uid(), s],
      active: this.section() === s,
    })),
  );

  protected readonly hasUsername = computed(() => !!this.sync.username());
  protected readonly state = computed(() => this.views.state(this.uid())());
  protected readonly view = computed(() => this.state().view);
  /** H-939: no view, no call and no error (a dropped view); a boolean so the open effect runs only on the change. */
  private readonly dropped = computed(() => isEmptyState(this.state()));
  protected readonly stores = computed(() => {
    const v = this.view();
    return v ? friendViewToStores(v) : null;
  });
  /** FRND-067 (b): the name from the view, else the friend edge; null when nothing knows it (a stranger, signed out). */
  protected readonly knownName = computed(
    () => this.view()?.username || this.friends.friends().find((f) => f.uid === this.uid())?.username || null,
  );
  /** The name in the sections' own sentences (they only show once the view, and so the name, is there). */
  protected readonly name = computed(() => this.knownName() ?? FRIEND_TEXT.unknownName);
  protected readonly initial = computed(() => usernameInitial(this.name()));
  /** F8 / Friends finding 5 (H-1423): signed in with a username, and the server says this is not a friend. */
  protected readonly notFriends = computed(() => this.gate.open() && this.hasUsername() && this.state().error === 'not-friends');
  protected readonly tradeQuery = computed(() => tradeQuery(this.uid()));
  /** The deck's name for the title and breadcrumb (null while loading or when it isn't shared). */
  protected readonly deckName = computed(() => {
    const id = this.deckId();
    return id ? (this.view()?.decks.find((d) => d.id === id)?.name ?? null) : null;
  });

  protected readonly catalog = signal<CollectionCatalogView | null>(null);
  protected readonly catalogFailed = signal(false);
  protected readonly banData = signal<BanListFile | null>(null);
  protected readonly legality = signal<LegalityData | null>(null);
  /** FRND-073: the deck page draws its own header, while loading and once it has the view. */
  protected readonly deckPage = computed(
    () =>
      this.section() === 'deck' &&
      this.gate.open() &&
      this.hasUsername() &&
      !this.catalogFailed() &&
      this.state().error !== 'sharing-unreadable' &&
      (!!this.view() || !this.state().error),
  );

  // ---- FRND-025 (b), (d): the count line
  private readonly header = inject(FriendHeader);
  private readonly shown = computed(() => !!this.view() && !!this.catalog() && this.state().error !== 'sharing-unreadable');
  /** What the section on screen set; one left by the section before it is not shown. */
  protected readonly count = computed(() => {
    const c = this.header.count();
    return this.shown() && c?.section === this.section() ? c : null;
  });
  /** The section's skeleton shows. */
  protected readonly countLoading = computed(() => !this.shown() && !this.state().error && !this.catalogFailed());
  protected readonly refreshing = computed(() => this.state().loading && !!this.view());
  private catalogSeq = 0;
  /** H-939: my own Remove friend from this page drops the view and leaves; no call for the page that is closing. */
  private leaving = false;

  constructor() {
    // FRND-021: the friends list gives the name before the view arrives and for "no longer friends".
    inject(DestroyRef).onDestroy(this.friends.watchList());
    // FRND-068: open the view (cached for 10 minutes) whenever the friend changes and the gate is open. The gate opens
    // from the sync log before the session restores (H-865), so this runs with `sync.uid()` still null; it reads the uid
    // too, so an account switch (which clears every view) opens the view again for the new account.
    // H-939 FRND-023: it also runs when the view is dropped while the page is open (the friend's edge went), so the
    // page asks again and shows FRND-067 (b) instead of nothing.
    effect(() => {
      const uid = this.uid();
      this.sync.uid();
      this.dropped();
      if (!this.gate.open() || !this.hasUsername() || !uid || this.leaving) return;
      untracked(() => void this.views.open(uid));
    });
    // FRND-067 (e): "Offline." with nothing to show has no button, so the view loads once the device is back online.
    effect(() => {
      const s = this.state();
      const uid = this.uid();
      if (this.sync.online() && !s.view && s.error === 'offline' && this.gate.open() && this.hasUsername() && !this.leaving) {
        untracked(() => void this.views.open(uid));
      }
    });
    // FRND-074 (c): Try again keeps focus while it runs; once the view is there, focus goes to the h1.
    headingAfterBanner('.load-failed, .sharing-unreadable', () => this.state().error === 'failed' || this.state().error === 'sharing-unreadable');
    // FRND-001: document.title uses the friend's username, never the uid (the breadcrumb reads it).
    effect(() => {
      const section = this.section();
      const page =
        section === 'deck' ? (this.deckName() ?? FRIEND_TEXT.decks) : section === 'decks' ? FRIEND_TEXT.decks : section === 'wishlist' ? FRIEND_TEXT.wishlist : FRIEND_TEXT.collection;
      // F8 (H-1423): the breadcrumb reads "Not a friend" for a stranger; an unknown name is left out (no "this player").
      if (this.notFriends()) this.title.setTitle(pageTitle(FRIEND_TEXT.notAFriend));
      else this.title.setTitle(pageTitle(this.knownName() ?? '', page));
    });
    void this.loadCards();
    // H-1776: the stand-in list arrived or changed: the catalog alone is swapped; the view, search and dialog stay.
    this.cardData.sourceChanged.pipe(takeUntilDestroyed()).subscribe(() => void this.loadCatalog());
    inject(DestroyRef).onDestroy(() => this.catalogSeq++); // a load still running changes nothing
  }

  private async loadCatalog(): Promise<void> {
    const seq = ++this.catalogSeq;
    const r = await this.cardData.loadCatalog();
    if (seq !== this.catalogSeq) return;
    if (r.status === 'ok') {
      keepingFocus(this.injector, () => this.catalog.set(r.catalog));
      this.catalogFailed.set(false);
    } else if (!this.catalog()) this.catalogFailed.set(true);
  }

  private async loadCards(): Promise<void> {
    await this.loadCatalog();
    this.banData.set(await this.cardData.loadBans().catch(() => null));
    this.legality.set(await Promise.resolve().then(() => this.cardData.loadLegalityData()).catch(() => null));
  }

  /** FRND-069: Refresh fetches again (offline it does nothing, H-1890). */
  protected refresh(): void {
    if (!this.sync.online() || this.state().loading) return;
    void this.views.open(this.uid(), true);
  }

  protected retry(): void {
    void this.views.open(this.uid(), true);
  }

  protected addUsername(e: Event): void {
    void this.sync.openAddUsername(e.currentTarget as HTMLElement);
  }

  /** FRND-022 / FRND-025: Remove friend from the friend's pages; back to Friends when done. */
  protected async remove(): Promise<void> {
    if (!this.sync.online()) return; // H-1890
    const name = this.name();
    const trades = this.friends.openTrades().get(this.uid()) ?? 0;
    const ref = openConfirmDialog(this.dialog, {
      title: FRIENDS_TEXT.removeTitle(name),
      body: FRIENDS_TEXT.removeBody,
      note: trades > 0 ? FRIENDS_TEXT.removeTrades(name) : undefined,
      confirm: FRIENDS_TEXT.removeConfirm,
      danger: true,
    });
    if ((await firstValueFrom(ref.afterClosed())) !== true) return;
    this.leaving = true;
    const r = await this.friends.remove({ uid: this.uid(), username: name });
    this.leaving = r === 'ok';
    if (r === 'ok') void this.router.navigate(['/friends']);
    else if (r !== 'gone') this.snackBar.open(FRIENDS_TEXT.removeFailed, 'OK', noticeOptions('error'));
  }
}
