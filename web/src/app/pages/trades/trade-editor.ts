import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { sameAsId } from '../../core/decks/printing-of';
import { FriendViews, isEmptyState } from '../../core/friends/friend-view.service';
import { pageTitle } from '../../core/page-title';
import { FriendsService } from '../../core/friends/friends.service';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { SignInPanel } from '../../core/sync/sign-in-panel';
import { SyncService } from '../../core/sync/sync.service';
import { TradesService } from '../../core/trades/trades.service';
import { ListenerState } from '../../core/friends/listener-state';
import { BackLink } from '../../shared/back-link';
import { Banner } from '../../shared/banner';
import { STAND_IN_LINE_TEXT } from '../../shared/cards/stand-in-text';
import { CardThumb } from '../../shared/deck/card-thumb';
import { openConfirmDialog } from '../../shared/dialog/confirm-dialog';
import { dialogConfig } from '../../shared/dialog/dialog-sizes';
import { EmptyState } from '../../shared/empty-state';
import { FRIENDS_TEXT } from '../../shared/friends/friends';
import { Icon } from '../../shared/icon';
import { MetaChip } from '../../shared/meta-chip';
import { PriceAttribution } from '../../shared/prices/card-price';
import { pageDrawn } from '../../shared/second-press';
import { noticeOptions } from '../../shared/sync/notice';
import { focusLandedHeading, headingAfterBanner } from '../../shared/trades/focus-heading';
import {
  TRADE_TEXT,
  addCopy,
  removeCopy,
  clampLines,
  counterDraft,
  draftChanged,
  draftOffer,
  draftTotals,
  emptyDraft,
  friendCounts,
  friendName,
  friendOf,
  lineTag,
  liveChange,
  myCopyKeys,
  myCountText,
  type CountParts,
  myCounts,
  friendCountText,
  nothingDisabled,
  oneSidedSentence,
  pickBlocked,
  prefillFromQuery,
  removeLine,
  reviewBlock,
  setCount,
  shownLines,
  sourceNote,
  stepMax,
  takeSources,
  toggleNothing,
  type Side,
  type TradeDraft,
  type TradeQuery,
} from '../../shared/trades/trade-screen';
import { offeredBefore } from '@shared/trades';
import { TRADE_MAX_LINES, copiesOf, tradeErrorText, type TradeCallFailure, type TradeLine, type TradeRow } from '../../shared/trades/trades';
import { TradeCards } from './trade-cards';
import { type DetailsLine, lineId, openLineDetails, lineLandscape } from './trade-line-details';
import { TRADE_PICKER_TITLE_ID, TradePicker, type PickRow, type TradePickerData } from './trade-picker';
import { BreakpointObserver } from '@angular/cdk/layout';
import { addCardsDialogConfig } from '../../shared/add-cards/add-cards-shell';
import { PHONE } from '../../shared/card-sheet/card-sheet';
import { TradeReview, type TradeReviewData } from './trade-review';

/** T13 (H-1423): the Sending line keeps only a source note that warns (a deck will be missing the card). */
const warningOnly = (n: { text: string; warning: boolean } | null) => (n?.warning ? n : null);

/** TRADE-019 after TRADE-099: counters opened from a failed accept start with the amounts reduced to what can be sent now. */
export const REDUCE_ON_COUNTER = new Set<string>();

/** One line as the editor shows it. */
interface EditorLine extends DetailsLine {
  readonly landscape: boolean | null;
  readonly max: number;
  readonly countText: CountParts;
  readonly note: { text: string; warning: boolean } | null;
  readonly tag: 'changed' | 'new' | null;
  readonly short: boolean;
}

/**
 * SPEC-019 TRADE-004, 005, 010…017, 019, 101, 113, 115, 140 (H-834; layout brief H-830 §7.1…7.4, §7.6): the trade
 * screen at `/friends/trades/new?with=<uid>` (Ask for this card adds `&card=&ask=`, a wishlist Trade `&card=&printing=
 * &count=`) and `/friends/trades/<id>/counter`. Two columns from the viewer's side (Sending = your copies except locked
 * decks; Receiving = the friend's visible collection from `getFriendView`), a "sends nothing" box on each (only one
 * ticked; RJ: "a trade can always be completely one sided. it just has to be clear to both parties"), Review trade with
 * the TRADE-015 rule, the Review dialog, then propose / counter (flush first, TRADE-101). Leaving with unsent changes
 * asks first (TRADE-017).
 */
@Component({
  selector: 'app-trade-editor',
  providers: [TradeCards],
  imports: [BackLink, Banner, CardThumb, EmptyState, Icon, MetaChip, MatButton, MatCheckbox, MatIconButton, NgTemplateOutlet, PriceAttribution, RouterLink, SignInPanel],
  templateUrl: './trade-editor.html',
  styleUrl: './trade-page.scss',
})
export class TradeEditorPage {
  protected readonly gate = inject(SignInGate);
  protected readonly sync = inject(SyncService);
  private readonly trades = inject(TradesService);
  private readonly friends = inject(FriendsService);
  private readonly views = inject(FriendViews);
  protected readonly cards = inject(TradeCards);
  private readonly dialog = inject(MatDialog);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly text = TRADE_TEXT;
  protected readonly standInText = STAND_IN_LINE_TEXT;
  protected readonly lineId = lineId;
  protected readonly friendsText = FRIENDS_TEXT;
  protected readonly maxLines = TRADE_MAX_LINES;

  private readonly query = toSignal(this.route.queryParamMap, { requireSync: true });
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  private readonly data = toSignal(this.route.data.pipe(map((d) => d['tradeMode'] as 'new' | 'counter' | undefined)));
  protected readonly mode = computed(() => (this.data() === 'counter' ? 'counter' : 'new'));
  protected readonly tradeId = computed(() => this.params().get('tradeId'));
  protected readonly me = computed(() => this.sync.uid() ?? '');
  protected readonly hasUsername = computed(() => !!this.sync.username());

  /** Counter: the trade as it stands (undefined while loading, null when it can't be read). */
  protected readonly trade = signal<TradeRow | null | undefined>(undefined);
  /** H-1882: what the listener has told us; a trade the cache doesn't hold isn't "Trade not found". */
  private readonly load = new ListenerState(this.sync.online);
  private readonly retries = signal(0);
  protected readonly failedBanner = computed(
    () => this.sync.online() && this.mode() === 'counter' && this.trade() === undefined && this.load.failed(),
  );
  /** TRADE-115: what changed under the screen (actions become `aria-disabled`). */
  protected readonly change = signal<{ text: string; showIt: boolean } | null>(null);

  protected readonly friendUid = computed(() => {
    if (this.mode() === 'new') return this.query().get('with') ?? '';
    const t = this.trade();
    return t ? friendOf(t, this.me()) : '';
  });
  protected readonly friendState = computed(() => this.views.state(this.friendUid())());
  protected readonly view = computed(() => this.friendState().view);
  /** H-939: a dropped view (a boolean, so the open effect runs only on the change). */
  private readonly dropped = computed(() => isEmptyState(this.friendState()));
  /** The friend's name when anything knows it (null for a stranger uid). */
  private readonly knownName = computed(() => {
    const uid = this.friendUid();
    const current = this.friends.friends().find((f) => f.uid === uid)?.username ?? this.view()?.username ?? null;
    const t = this.trade();
    return t ? friendName(t, this.me(), current) : current;
  });
  protected readonly name = computed(() => this.knownName() ?? 'this player');
  /** Counter: the trade can be countered by me (pending, awaiting me). */
  protected readonly counterable = computed(() => {
    const t = this.trade();
    return !!t && t.status === 'pending' && t.awaiting === this.me();
  });

  protected readonly draft = signal<TradeDraft>(emptyDraft());
  private readonly start = signal<TradeDraft>(emptyDraft());
  /** Counter: the offer as the viewer saw it (for the "changed" / "new" tags, TRADE-019). */
  private readonly original = signal<{ give: TradeLine[]; get: TradeLine[] } | null>(null);
  private readonly ready = signal(false);
  protected readonly reviewMsg = signal<string | null>(null);
  /** Lines the server said are short (brief §7.4: Back returns to the screen with those lines marked). */
  private readonly shortKeys = signal<ReadonlySet<string>>(new Set());
  private sent = false;
  private tradeIdForRetry: string | undefined;

  protected readonly heading = computed(() => (this.mode() === 'counter' ? TRADE_TEXT.counterTitle(this.name()) : TRADE_TEXT.newTitle(this.name())));
  /**
   * Friends finding 6 / T7 / T8 / T15 (H-1423): the guard states, each its heading (the page's h1) and one button. Only
   * once signed in with a username (the sign-in panel and Add username keep the normal header). F8: an unknown name
   * never reads "this player".
   */
  protected readonly guard = computed((): { heading: string; kind: 'friends' | 'trades' | 'view' } | null => {
    if (!this.gate.open() || !this.hasUsername()) return null;
    if (this.mode() === 'new' && !this.friendUid()) return { heading: 'Pick a friend to trade with', kind: 'friends' };
    if (this.mode() === 'counter') {
      const t = this.trade();
      if (t === undefined) return null;
      if (t === null) return { heading: TRADE_TEXT.notFoundHeading, kind: 'trades' };
      if (!this.counterable() && !this.change()) return { heading: "This trade can't be countered", kind: 'view' };
    }
    if (this.friendState().error === 'not-friends') {
      const known = this.knownName();
      return { heading: known ? `You're not friends with ${known}.` : "You're not friends.", kind: 'friends' };
    }
    return null;
  });
  protected readonly totals = computed(() => draftTotals(this.draft()));
  protected readonly giveCount = computed(() => copiesOf(shownLines(this.draft(), 'give')));
  protected readonly getCount = computed(() => copiesOf(shownLines(this.draft(), 'get')));

  protected readonly giveLines = computed(() => this.lines('give'));
  protected readonly getLines = computed(() => this.lines('get'));

  constructor() {
    inject(DestroyRef).onDestroy(this.friends.watchList());
    // The friend's visible collection (FRND-068: cached 10 minutes; Refresh forces). Opened once the account is known
    // and again after an account switch (`me()` changes; FriendViews clears every view then).
    // H-939 FRND-023: and again when the view is dropped while the screen is open (the friend's edge went).
    effect(() => {
      const uid = this.friendUid();
      this.dropped();
      if (!this.gate.open() || !this.me() || !uid) return;
      untracked(() => void this.views.open(uid));
    });
    headingAfterBanner('.load-failed', this.failedBanner);
    // Counter: load and watch the trade (TRADE-115). The same trade again is Try again (H-1882).
    let watched = '';
    effect((onCleanup) => {
      const id = this.mode() === 'counter' && this.gate.open() && this.me() ? (this.tradeId() ?? '') : '';
      this.retries();
      const again = id === watched;
      watched = id;
      if (!id) return this.load.stop();
      if (again) this.load.restart();
      else this.load.start();
      let first = true;
      onCleanup(
        this.trades.watch(
          id,
          (row, fromServer) => {
            if (!this.load.accept(row ? 1 : 0, fromServer)) return;
            if (first) {
              first = false;
              this.trade.set(row);
              // H-2143: Counter pressed twice never ticks the "sends nothing" box that comes in its place.
              afterNextRender(pageDrawn, { injector: this.injector });
              return;
            }
            const shown = untracked(() => this.trade());
            if (shown && !this.sent) {
              const c = liveChange(shown, row, this.me(), untracked(() => this.name()));
              if (c) this.change.set(c);
            }
          },
          () => this.load.fail(),
        ),
      );
    });
    // The pre-fill, once the data it needs is there.
    effect(() => {
      if (this.ready()) return;
      const mode = this.mode();
      if (mode === 'new') {
        const q = this.tradeQuery();
        if (q.printing && !this.cards.places()) return;
        const places = this.cards.places();
        const card = q.card ?? '';
        const id = (c: string) => sameAsId(this.cards.catalog(), card, c);
        const d = prefillFromQuery(
          q,
          places ? myCopyKeys(places, card) : [],
          (c) => myCounts(places, card, c).available,
          (c) => id(c) === id(q.printing ?? ''),
        );
        untracked(() => this.begin(d, null));
        return;
      }
      const t = this.trade();
      if (!t || !this.me()) return;
      const d = counterDraft(t, this.me());
      if (REDUCE_ON_COUNTER.has(t.id)) {
        // TRADE-019 / TRADE-099: reduced to what can be sent now; empty lines dropped.
        if (!this.cards.places() || !this.view()) return;
        REDUCE_ON_COUNTER.delete(t.id);
        const reduced = { ...d, give: clampLines(d.give, (l) => this.maxOf('give', l)), get: clampLines(d.get, (l) => this.maxOf('get', l)) };
        untracked(() => this.begin(reduced, { give: [...d.give], get: [...d.get] }));
        return;
      }
      untracked(() => this.begin(d, { give: [...d.give], get: [...d.get] }));
    });
    // PRICE-145 (H-1776): an unknown printing on the trade may cause the early re-read of the stand-in list.
    effect(() => {
      const d = this.draft();
      this.cards.checkPrintings([...d.give, ...d.get]);
    });
    effect(() => this.title.setTitle(pageTitle(this.mode() === 'counter' ? 'Counter-offer' : TRADE_TEXT.newTrade)));
    // Browser leave (reload, close): the native prompt while there are unsent changes (TRADE-017).
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (this.dirty()) e.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('beforeunload', beforeUnload));
  }

  private tradeQuery(): TradeQuery {
    const q = this.query();
    return { with: q.get('with'), card: q.get('card'), ask: q.get('ask'), printing: q.get('printing'), count: q.get('count') };
  }

  private begin(d: TradeDraft, original: { give: TradeLine[]; get: TradeLine[] } | null): void {
    this.draft.set(d);
    this.start.set(d);
    this.original.set(original);
    this.ready.set(true);
  }

  /** TRADE-013: a line's maximum: available (yours), visibleAvailable (theirs) or allowedReceive in a counter (TRADE-019). */
  private maxOf(side: Side, l: Pick<TradeLine, 'cardKey' | 'copyKey'>): number {
    if (side === 'give') return myCounts(this.cards.places(), l.cardKey, l.copyKey).available;
    const v = friendCounts(this.view(), l.cardKey, l.copyKey).available;
    const t = this.trade();
    // allowedReceive without the friend's true `available` (the server checks it, TRADE-081).
    return t ? Math.max(v, offeredBefore(t, this.friendUid(), l.cardKey, l.copyKey)) : v;
  }

  private lines(side: Side): EditorLine[] {
    const d = this.draft();
    const original = this.original();
    const short = this.shortKeys();
    const info = this.cards.info();
    const places = this.cards.places();
    return d[side].map((line) => {
      const max = this.maxOf(side, line);
      const counts = side === 'give' ? myCounts(places, line.cardKey, line.copyKey) : friendCounts(this.view(), line.cardKey, line.copyKey);
      const rows = places?.byCard[line.cardKey]?.rows ?? [];
      return {
        side,
        line,
        name: this.cards.name(line.cardKey),
        printing: this.cards.printing(line.copyKey, line.cardKey),
        standIn: this.cards.standIn(line.cardKey, line.copyKey),
        thumb: this.cards.thumb(line.cardKey, line.copyKey),
        landscape: lineLandscape(this.cards, line.cardKey),
        max,
        // T13 (H-1423): "3 available" on both sides; only a deck source keeps its warning (the quiet "From Card Inbox"
        // note is gone).
        countText: side === 'give' ? myCountText(counts) : friendCountText({ ...counts, available: max }, false),
        note: side === 'give' ? warningOnly(sourceNote(takeSources(rows, line.copyKey, line.count, info), info)) : null,
        tag: original ? lineTag(original[side], line) : null,
        short: short.has(`${side}|${line.cardKey}|${line.copyKey}`),
      };
    });
  }

  /** What the line's button describes beside its name: the "changed" / "new" tag, the counts and the deck note. */
  protected describedBy(l: EditorLine, id: string): string | null {
    const parts = [l.tag && 'tag', (l.standIn || l.countText.text || l.countText.chip) && 'facts', l.note && 'note'];
    return parts.flatMap((p) => (p ? [`${id}-${p}`] : [])).join(' ') || null;
  }

  /** TRADE-021: a line's read-only card details; Previous / Next through Sending, then Receiving. The draft stays as it is. */
  protected openDetails(l: EditorLine): void {
    const lines = () => [...(this.draft().giveNothing ? [] : this.giveLines()), ...(this.draft().getNothing ? [] : this.getLines())];
    openLineDetails(this.dialog, this.breakpoints.isMatched(PHONE), this.cards, this.host.nativeElement, lines, lineId(l.side, l.line));
  }

  /** TRADE-017: changes nobody has sent. */
  private dirty(): boolean {
    return !this.sent && this.ready() && draftChanged(this.start(), this.draft());
  }

  // ---- the boxes and lines ----

  protected nothingDisabled(side: Side): boolean {
    return nothingDisabled(this.draft(), side);
  }

  protected toggle(side: Side): void {
    if (this.blocked()) return;
    this.draft.update((d) => toggleNothing(d, side));
    this.reviewMsg.set(null);
  }

  protected step(side: Side, l: EditorLine, by: number): void {
    if (this.blocked()) return;
    if (by > 0 && l.line.count >= stepMax(l.max)) return;
    if (by < 0 && l.line.count <= 1) return;
    this.draft.update((d) => setCount(d, side, l.line.cardKey, l.line.copyKey, l.line.count + by, Math.max(l.max, l.line.count)));
  }

  /** TRADE-013 (H-1889): focus goes to the next line's Remove, else the previous one's, else that column's Add button. */
  protected remove(side: Side, l: EditorLine, index: number): void {
    if (this.blocked()) return;
    this.draft.update((d) => removeLine(d, side, l.line.cardKey, l.line.copyKey));
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        const buttons = root.querySelectorAll<HTMLElement>(`.lines[data-side="${side}"] .remove`);
        const target = buttons[index] ?? buttons[index - 1] ?? root.querySelector<HTMLElement>(`.add-cards[data-side="${side}"]`);
        target?.focus();
      },
      { injector: this.injector },
    );
  }

  protected retry(): void {
    if (!this.load.retrying()) this.retries.update((n) => n + 1);
  }

  protected atMax(l: EditorLine): boolean {
    return l.line.count >= stepMax(l.max);
  }

  /** TRADE-115 / offline / not friends: the screen's actions are `aria-disabled`. */
  protected readonly blocked = computed(() => !!this.change() || !this.sync.online() || this.friendState().error === 'not-friends');

  // ---- pickers (TRADE-011, TRADE-012) ----

  private readonly pickRows = (side: Side) =>
    computed((): PickRow[] => {
      const d = this.draft();
      const f = this.name();
      const out: PickRow[] = [];
      const push = (cardKey: string, copyKey: string) => {
        const counts = side === 'give' ? myCounts(this.cards.places(), cardKey, copyKey) : friendCounts(this.view(), cardKey, copyKey);
        if (counts.owned < 1) return;
        const max = side === 'give' ? counts.available : this.maxOf('get', { cardKey, copyKey });
        const onTrade = d[side].find((l) => l.cardKey === cardKey && l.copyKey === copyKey)?.count ?? 0;
        const atLimit = onTrade === 0 && d[side].length >= TRADE_MAX_LINES;
        out.push({
          cardKey,
          copyKey,
          name: this.cards.name(cardKey),
          printing: this.cards.printing(copyKey, cardKey),
          standIn: this.cards.standIn(cardKey, copyKey),
          thumb: this.cards.thumb(cardKey, copyKey),
          countText: side === 'give' ? myCountText(counts) : friendCountText({ ...counts, available: max }),
          blocked: pickBlocked({ ...counts, available: max }),
          onTrade,
          full: atLimit ? TRADE_TEXT.tooManyLines : onTrade >= 1 && onTrade >= stepMax(max) ? (side === 'give' ? TRADE_TEXT.maxMine : TRADE_TEXT.maxTheirs(f)) : null,
        });
      };
      if (side === 'give') {
        const places = this.cards.places();
        for (const k of Object.keys(places?.byCard ?? {})) for (const c of myCopyKeys(places, k)) push(k, c);
      } else {
        for (const [k, byKey] of Object.entries(this.view()?.collection ?? {})) for (const c of Object.keys(byKey)) push(k, c);
      }
      return out.sort((a, b) => a.name.localeCompare(b.name) || a.printing.localeCompare(b.printing));
    });
  private readonly giveRows = this.pickRows('give');
  private readonly getRows = this.pickRows('get');

  protected async openPicker(side: Side, e: Event): Promise<void> {
    if (this.blocked()) return;
    const opener = e.currentTarget as HTMLElement;
    const f = this.name();
    const data: TradePickerData = {
      title: side === 'give' ? TRADE_TEXT.addMine : TRADE_TEXT.addTheirs(f),
      rows: side === 'give' ? this.giveRows : this.getRows,
      catalog: this.cards.catalog,
      add: (r) => {
        this.draft.update((d) => addCopy(d, side, r.cardKey, r.copyKey, side === 'give' ? myCounts(this.cards.places(), r.cardKey, r.copyKey).available : this.maxOf('get', r)));
        this.reviewMsg.set(null);
      },
      remove: (r) => {
        this.draft.update((d) => removeCopy(d, side, r.cardKey, r.copyKey));
        this.reviewMsg.set(null);
      },
      none: side === 'give' ? "You don't have any cards to trade yet." : `${f} has no cards to trade right now.`,
    };
    // SEARCH-067 (H-1191): the shared Add cards shell's size and focus on open (the sheet, not the box, on phones).
    const phone = this.breakpoints.isMatched(PHONE);
    const ref = this.dialog.open(TradePicker, { ...addCardsDialogConfig(phone), data, ariaLabelledBy: TRADE_PICKER_TITLE_ID, restoreFocus: opener });
    await firstValueFrom(ref.afterClosed());
    if (opener.isConnected && document.activeElement !== opener) opener.focus();
  }

  /** TRADE-012: Refresh reloads the friend's view (the server checks again anyway). */
  protected refresh(): void {
    void this.views.open(this.friendUid(), true);
  }

  // ---- review and send (TRADE-015, TRADE-101, TRADE-113) ----

  protected async review(): Promise<void> {
    if (this.blocked()) return;
    const d = this.draft();
    const f = this.name();
    const msg = reviewBlock(d, f);
    this.reviewMsg.set(msg);
    if (msg) return;
    const offer = draftOffer(d);
    const info = this.cards.info();
    const places = this.cards.places();
    const counter = this.mode() === 'counter';
    // TRADE-015 / H-1212 (B3): "2 × Ion Arc" with the printing code on a muted second line.
    const lineText = (l: TradeLine) => `${l.count} × ${this.cards.name(l.cardKey)}`;
    const data: TradeReviewData = {
      title: counter ? TRADE_TEXT.reviewCounterTitle(f) : TRADE_TEXT.reviewTitle(f),
      oneSided: oneSidedSentence('review', offer.emptySide, true, this.sync.username() ?? '', f, copiesOf(offer.sending) || copiesOf(offer.receiving)),
      give: offer.sending.map((l) => {
        const decks = takeSources(places?.byCard[l.cardKey]?.rows ?? [], l.copyKey, l.count, info).filter((s) => s.place.kind === 'deck');
        const names = decks.map((s) => (s.place.kind === 'deck' ? (info.decks[s.place.deckId]?.name ?? '') : ''));
        return { text: lineText(l), code: this.cards.printing(l.copyKey, l.cardKey), deckNote: names.length ? TRADE_TEXT.reviewDeckNote(names.join(', ')) : null };
      }),
      get: offer.receiving.map((l) => ({ text: lineText(l), code: this.cards.printing(l.copyKey, l.cardKey), deckNote: null })),
      giveCount: copiesOf(offer.sending),
      getCount: copiesOf(offer.receiving),
      footer: TRADE_TEXT.reviewFooter(f),
      confirm: counter ? TRADE_TEXT.sendCounter : TRADE_TEXT.sendTrade,
      send: () => this.send(),
    };
    const ref = this.dialog.open<TradeReview, TradeReviewData, boolean>(TradeReview, dialogConfig('medium', { data }));
    if ((await firstValueFrom(ref.afterClosed())) !== true) return;
    this.sent = true;
    const notice = counter ? TRADE_TEXT.counterSent(f) : TRADE_TEXT.sent(f);
    const id = this.sentId;
    const n = this.snackBar.open(notice, TRADE_TEXT.view, noticeOptions('success'));
    n.onAction().subscribe(() => void this.router.navigate(['/friends', 'trades', id]));
    await this.router.navigate(['/friends', 'trades']);
    // TRADE-015 (H-1889): focus moves to the h1 of the page you land on, once it is there.
    focusLandedHeading(this.host.nativeElement);
  }

  private sentId = '';

  /** The Review dialog's Send: the callable (after the flush); null on success, else the TRADE-150 message. */
  private async send(): Promise<string | null> {
    const offer = draftOffer(this.draft());
    const f = this.name();
    let r: { ok: true } | TradeCallFailure;
    if (this.mode() === 'counter') {
      const t = this.trade();
      if (!t) return TRADE_TEXT.sendFailed;
      r = await this.trades.counter({ tradeId: t.id, expectedRevision: t.revision }, offer);
      this.sentId = t.id;
    } else {
      const res = await this.trades.propose({ friendUid: this.friendUid(), ...offer, tradeId: this.tradeIdForRetry });
      this.tradeIdForRetry = res.tradeId; // TRADE-061: a retry reuses the id, so a lost response never makes two trades
      this.sentId = res.tradeId;
      r = res;
    }
    if (r.ok) return null;
    // Brief §7.4: the lines the server found short are marked on the screen.
    const lines = r.details?.lines ?? [];
    this.shortKeys.set(new Set(lines.map((l) => `${l.side === 'self' ? 'give' : 'get'}|${l.cardKey}|${l.copyKey}`)));
    if (r.details?.reason === 'RECEIVING_UNAVAILABLE') this.refresh();
    return tradeErrorText(r, { friend: f, cardLabel: (k, c) => this.cards.label(k, c) });
  }

  /** TRADE-017: the route guard. */
  canLeave(): Promise<boolean> | boolean {
    if (!this.dirty()) return true;
    const ref = openConfirmDialog(this.dialog, { title: TRADE_TEXT.discardTitle, confirm: TRADE_TEXT.discard, cancel: TRADE_TEXT.keepEditing, danger: true });
    return firstValueFrom(ref.afterClosed()).then((v) => v === true);
  }

  protected cancel(): void {
    void this.router.navigate(this.mode() === 'counter' && this.tradeId() ? ['/friends', 'trades', this.tradeId()] : ['/friends', 'trades']);
  }

  /** TRADE-115: "Show it" opens the trade as it is now. */
  protected showIt(): void {
    this.sent = true; // nothing to keep: the trade changed under this draft
    void this.router.navigate(['/friends', 'trades', this.tradeId()]);
  }

  protected addUsername(e: Event): void {
    void this.sync.openAddUsername(e.currentTarget as HTMLElement);
  }
}
