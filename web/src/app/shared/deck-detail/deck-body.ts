import { BreakpointObserver } from '@angular/cdk/layout';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ApplicationRef,
  Component,
  DestroyRef,
  ElementRef,
  InjectionToken,
  Injector,
  TemplateRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import type { DeckOwnershipView, DeckZone, OwnershipCard, ZoneSection } from '../../core/decks';
import { gridMove } from '../collection/collection-view';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { longJumpStart, playEnter } from '../motion';
import { startScopedTransition } from '../scoped-transition';
import { DeckCardRow } from './deck-card-row';
import { DeckCardTile } from './deck-card-tile';
import {
  DECK_VIEW_KEY,
  DETAIL_TEXT,
  DeckViewMode,
  ZONE_LABEL,
  cardId,
  findCard,
  firstCardId,
  navLabel,
  parseViewMode,
  sectionCounts,
} from './detail-view';
import { SectionBox, anchorScrollDelta, captureAnchor } from './view-anchor';

/** OWN-114: where the Card view / List view choice is kept (this device only). Replaceable in tests. */
export const DEVICE_STORAGE = new InjectionToken<Pick<Storage, 'getItem' | 'setItem'> | null>('DEVICE_STORAGE', {
  providedIn: 'root',
  factory: () => {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  },
});

type PanelTab = 'card' | 'missing';

/** From here up the deck pages show the persistent panel; below it a card opens in a dialog (OWN-111, OWN-113). */
export const DESKTOP = '(min-width: 64rem)';
/** OWN-110: gap between the sticky bars and a section heading after a jump; the current-section test uses the same line. */
const LAND_GAP = 12;
/** OWN-110: a jump counts as finished after this long without a scroll event (for browsers without `scrollend`, or a
 * jump stopped short). H-1218: it is decided one frame later, after that frame's scroll event (see `armJumpEnd`). */
const JUMP_IDLE_MS = 150;
/** OWN-160: frames after a Card / List switch in which the place is held. */
const PLACE_FRAMES = 6;
/** OWN-110: a jump has arrived within this distance of its target (fractional scroll positions, rounded page height). */
const JUMP_ARRIVED_PX = 1.5;
/** OWN-110: moving this much further from the target during a jump means the user scrolled away. */
const JUMP_AWAY_PX = 40;
/** OWN-110: room left beside the current link when the section bar scrolls sideways to show it. */
const NAV_MARGIN = 8;

/**
 * The body of a deck page (SPEC-005 OWN-011, OWN-110, OWN-111, OWN-114, OWN-160; Brief H-1883 §4.1): the sticky section
 * bar with the Card / List view toggle, the six sections in Riot order, and from 64rem the persistent panel with the
 * Card and Missing tabs. It reads only the deck's `DeckOwnershipView`, never a store; what the panel tabs hold, the card
 * dialog below 64rem and the polite status line are the page's. Projected content goes under the last section.
 * The host has no box (`display: contents`), so the bar and the panel stick within the page.
 */
@Component({
  selector: 'app-deck-body',
  imports: [NgTemplateOutlet, Icon, MetaChip, DeckCardTile, DeckCardRow],
  templateUrl: './deck-body.html',
  styleUrl: './deck-body.scss',
  host: {
    '(window:scroll)': 'onScroll()',
    '(window:scrollend)': 'onScrollEnd()',
  },
})
export class DeckBody {
  readonly view = input.required<DeckOwnershipView>();
  /** The deck page's own address, for the section links (`<deckHref>#zone-<zone>`). */
  readonly deckHref = input.required<string>();
  /** The Card tab's content; the card shown is the template's implicit value. */
  readonly cardPanel = input.required<TemplateRef<{ $implicit: OwnershipCard }>>();
  /** The Missing tab's content. */
  readonly missingPanel = input.required<TemplateRef<unknown>>();
  /** The card the user picked; null = the first card (OWN-111 (b)). Never stored. */
  readonly selectedId = model<string | null>(null);
  /** Below 64rem: a card was pressed; the page opens its dialog. */
  readonly cardOpened = output<string>();
  /** Text for the page's polite status line. */
  readonly announce = output<string>();

  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly appRef = inject(ApplicationRef);
  private readonly device = inject(DEVICE_STORAGE);

  protected readonly text = DETAIL_TEXT;
  protected readonly zoneLabel = ZONE_LABEL;
  protected readonly navLabel = navLabel;
  protected readonly cardId = cardId;
  protected readonly isDesktop = toSignal(inject(BreakpointObserver).observe(DESKTOP).pipe(map((s) => s.matches)), { initialValue: true });

  protected readonly mode = signal<DeckViewMode>(parseViewMode(this.readDevice()));
  protected readonly currentZone = signal<DeckZone>('legend');
  /** The card the panel shows. */
  protected readonly shownId = computed(() => {
    const v = this.view();
    const p = this.selectedId();
    return p !== null && findCard(v, p) ? p : firstCardId(v);
  });
  protected readonly shown = computed(() => findCard(this.view(), this.shownId()));
  protected readonly tab = signal<PanelTab>('card');
  /** Roving tab stop per section grid (OWN-038). */
  private readonly active = signal<Partial<Record<DeckZone, number>>>({});
  private readonly panelBody = viewChild<ElementRef<HTMLElement>>('panelBody');

  /** OWN-110: a section-bar jump in flight (its scroll target and last distance to it), and the section it pinned as current once it ended. */
  private jumping: { zone: DeckZone; top: number; left: number } | null = null;
  private pinned: { zone: DeckZone; y: number } | null = null;
  /** OWN-160 (c): the place a Card / List switch cut short by the page end left; `mode` is the view it was in. */
  private keptPlace: { mode: DeckViewMode; index: number; top: number; endY: number } | null = null;
  /** Ends the frames of `holdPlace()` in progress. */
  private stopHold: () => void = () => undefined;
  private jumpTimer: ReturnType<typeof setTimeout> | undefined;
  private jumpFrame = 0;

  constructor() {
    // OWN-111 (b): a picked card that left the deck is replaced by the first card, with a polite status.
    effect(() => {
      const v = this.view();
      const p = untracked(this.selectedId);
      if (p !== null && !findCard(v, p)) {
        untracked(() => {
          this.selectedId.set(null);
          this.announce.emit(DETAIL_TEXT.cardLeft);
        });
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.stopHold();
      this.clearJumpEnd();
    });
  }

  // ---------------------------------------------------------------- sections

  protected sectionCounts(s: ZoneSection): string[] {
    return sectionCounts(s, this.view());
  }

  protected isActive(zone: DeckZone, i: number): boolean {
    return (this.active()[zone] ?? 0) === i;
  }

  /**
   * OWN-110: the section in view gets `aria-current="location"`: the last section whose heading has reached the
   * landing line (the bottom of the sticky bars plus `LAND_GAP`, the same line `jump()` scrolls a heading to). While a
   * jump is in flight the target stays current; after it, the target stays current until the user scrolls the page
   * (a section near the end of the page may not be able to reach the line). H-791: only an arrival ends a jump (or the
   * user scrolling away), so a late `scrollend` of an earlier scroll does not.
   */
  protected onScroll(): void {
    const v = this.view();
    const y = this.scrollY();
    if (this.keptPlace && Math.abs(y - this.keptPlace.endY) >= 2) this.keptPlace = null;
    if (this.jumping) {
      const left = this.jumpDistance(this.jumping.top);
      if (left <= this.jumping.left + JUMP_AWAY_PX) {
        this.jumping.left = left;
        this.armJumpEnd();
        return;
      }
      this.clearJumpEnd();
      this.jumping = null;
    }
    if (this.pinned) {
      if (Math.abs(y - this.pinned.y) < 2) return;
      this.pinned = null;
    }
    const line = this.stickyOffset() + LAND_GAP + 2;
    let current: DeckZone = v.sections[0]?.zone ?? 'legend';
    for (const s of v.sections) {
      const el = this.doc.getElementById(`zone-${s.zone}`);
      if (el && el.getBoundingClientRect().top <= line) current = s.zone;
    }
    this.setCurrentZone(current);
  }

  private scrollY(): number {
    return this.doc.defaultView?.scrollY ?? 0;
  }

  private stickyOffset(): number {
    const header = this.doc.querySelector('.site-header')?.getBoundingClientRect().height ?? 64;
    const bar = this.doc.querySelector('.deck-bar')?.getBoundingClientRect().height ?? 52;
    return header + bar;
  }

  /** Marks the current section and keeps its link visible in the bar by scrolling only the bar (never the page). */
  private setCurrentZone(zone: DeckZone): void {
    if (zone === this.currentZone()) return;
    this.currentZone.set(zone);
    const nav = this.doc.querySelector<HTMLElement>('.section-nav');
    const link = nav?.querySelector<HTMLElement>(`a[data-zone="${zone}"]`);
    if (!nav || !link) return;
    const n = nav.getBoundingClientRect();
    const l = link.getBoundingClientRect();
    // Instant and on the bar only: a page scroll (a jump in flight) is never touched.
    if (l.left < n.left) nav.scrollLeft += Math.floor(l.left - n.left) - NAV_MARGIN;
    else if (l.right > n.right) nav.scrollLeft += Math.ceil(l.right - n.right) + NAV_MARGIN;
  }

  /**
   * OWN-110: an in-page link scrolls the page so the section heading lands just under the sticky bars (smoothly
   * unless reduced motion), focuses the heading and marks the section current at once. The page scroll is the only
   * scroll started; `onScroll` leaves it alone until it ends (`scrollend` at the target, or no scroll event for `JUMP_IDLE_MS`).
   */
  protected jump(e: Event, zone: DeckZone): void {
    e.preventDefault();
    const heading = this.doc.getElementById(`zone-${zone}`);
    const win = this.doc.defaultView;
    if (!heading || !win) return;
    const reduce = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    const top = Math.max(0, Math.round(this.scrollY() + heading.getBoundingClientRect().top - this.stickyOffset() - LAND_GAP));
    this.stopHold();
    this.pinned = null;
    this.jumping = { zone, top, left: Infinity };
    this.setCurrentZone(zone);
    heading.focus({ preventScroll: true });
    // Brief H-733 S15: a target more than 1.5 screens away is reached by an instant jump to one screen short of it,
    // then smooth scrolling for the last screen. Short jumps scroll smoothly all the way.
    const pre = longJumpStart(this.scrollY(), top, win.innerHeight);
    if (pre !== null && !reduce) win.scrollTo({ top: pre, behavior: 'instant' });
    win.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    this.armJumpEnd();
  }

  /** How far the page still is from `top`, or from the end of the page when it can't scroll that far. */
  private jumpDistance(top: number): number {
    const max = Math.max(0, this.doc.documentElement.scrollHeight - (this.doc.defaultView?.innerHeight ?? 0));
    return Math.abs(Math.min(top, max) - this.scrollY());
  }

  /** H-791: the `scrollend` of an earlier scroll can arrive right after a jump starts; only an arrival ends the jump. */
  protected onScrollEnd(): void {
    if (this.jumping && this.jumpDistance(this.jumping.top) <= JUMP_ARRIVED_PX) this.endJump();
  }

  /** At the target the section is pinned as current; a jump the user stopped short goes back to the normal test. */
  private endJump(): void {
    const jump = this.jumping;
    if (!jump) return;
    this.clearJumpEnd();
    this.jumping = null;
    if (this.jumpDistance(jump.top) <= JUMP_ARRIVED_PX) this.pinned = { zone: jump.zone, y: this.scrollY() };
    else this.onScroll();
  }

  /**
   * H-1218: the quiet moment is checked again in the next frame, after that frame's scroll event. A long task on the
   * main thread (150 ms or more) lets the timer run before the scroll event of a jump still under way; ending the jump
   * then dropped its target, and a short page's last section was never marked current. A scroll event in that frame
   * re-arms the timer (`onScroll`), so only a page that has really stopped ends the jump.
   */
  private armJumpEnd(): void {
    this.clearJumpEnd();
    const win = this.doc.defaultView;
    this.jumpTimer = setTimeout(() => {
      if (win?.requestAnimationFrame) this.jumpFrame = win.requestAnimationFrame(() => this.endJump());
      else this.endJump();
    }, JUMP_IDLE_MS);
  }

  private clearJumpEnd(): void {
    clearTimeout(this.jumpTimer);
    if (this.jumpFrame) this.doc.defaultView?.cancelAnimationFrame(this.jumpFrame);
    this.jumpFrame = 0;
  }

  /**
   * OWN-114 Card / List. Brief H-733 S1: the section at the reading line stays where it was (the views differ in
   * height, so the browser would otherwise clamp or keep a scroll offset that lands elsewhere), and the cards
   * cross-fade in place (`vt-view-swap`, styles.scss; the header, section bar and panel stay still). Reduced motion
   * or no view transitions: the same anchor, an instant swap. OWN-160: when the other view's page ends first, the
   * page stops at its end and the place is kept in memory; switching straight back returns to it.
   */
  protected setMode(mode: DeckViewMode): void {
    const v = this.view();
    const win = this.doc.defaultView;
    if (mode !== this.mode() && win) {
      const zones = v.sections.map((s) => s.zone);
      const line = this.stickyOffset() + LAND_GAP + 2;
      const boxes = this.sectionBoxes(zones);
      const anchor = captureAnchor(boxes, line, this.scrollY());
      const from = this.mode();
      const kept = this.keptPlace;
      this.keptPlace = null;
      const back = kept && kept.mode === mode && Math.abs(this.scrollY() - kept.endY) < 2 ? kept : null;
      void startScopedTransition(
        () => {
          this.mode.set(mode);
          this.appRef.tick();
          if (back) {
            this.holdPlace(() => this.sectionBoxes(zones)[back.index].top - back.top);
          } else if (anchor) {
            const left = () => anchorScrollDelta(anchor, this.sectionBoxes(zones)[anchor.index], line);
            this.holdPlace(left, () => {
              const cut = Math.abs(left()) >= 2;
              this.keptPlace = cut ? { mode: from, index: anchor.index, top: boxes[anchor.index].top, endY: this.scrollY() } : null;
            });
          }
        },
        'vt-view-swap',
        this.doc,
      );
    } else this.mode.set(mode);
    try {
      this.device?.setItem(DECK_VIEW_KEY, mode);
    } catch {
      // a full or blocked storage keeps the choice for this page only
    }
  }

  /**
   * Scrolls by what `left` says is missing, now and over the next `PLACE_FRAMES` frames (the new view can still change
   * height in its first frames), then reports with `placed`. The user's own input, or another switch, ends it.
   */
  private holdPlace(left: () => number, placed?: () => void): void {
    const win = this.doc.defaultView!;
    this.stopHold();
    const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    let frame = 0;
    let handle = 0;
    const stop = () => {
      win.cancelAnimationFrame(handle);
      for (const type of inputs) win.removeEventListener(type, stop);
      this.stopHold = () => undefined;
    };
    for (const type of inputs) win.addEventListener(type, stop, { passive: true });
    this.stopHold = stop;
    const step = () => {
      const dy = Math.round(left());
      if (dy !== 0) win.scrollBy({ top: dy, behavior: 'instant' });
      placed?.();
      if (++frame > PLACE_FRAMES) stop();
      else handle = win.requestAnimationFrame(step);
    };
    step();
  }

  /** Each section's heading top and section bottom, in viewport coordinates (S1 anchor). */
  private sectionBoxes(zones: readonly DeckZone[]): SectionBox[] {
    return zones.map((z) => {
      const top = this.doc.getElementById(`zone-${z}`)?.getBoundingClientRect().top ?? 0;
      const bottom = this.doc.getElementById(`section-${z}`)?.getBoundingClientRect().bottom ?? top;
      return { top, bottom };
    });
  }

  private readDevice(): string | null {
    try {
      return this.device?.getItem(DECK_VIEW_KEY) ?? null;
    } catch {
      return null;
    }
  }

  /** OWN-038: arrow-key roving inside one section's grid or list (one Tab stop per section). */
  protected onGridKey(e: KeyboardEvent, section: ZoneSection): void {
    const list = e.currentTarget as HTMLElement;
    const buttons = Array.from(list.querySelectorAll<HTMLElement>('[data-card]'));
    const index = buttons.indexOf((e.target as HTMLElement).closest<HTMLElement>('[data-card]')!);
    if (index < 0) return;
    const top = buttons[0].offsetTop;
    const cols = Math.max(1, buttons.filter((b) => b.offsetTop === top).length);
    const next = gridMove(e.key, e.ctrlKey || e.metaKey, index, buttons.length, cols);
    if (next === null) return;
    e.preventDefault();
    this.active.update((a) => ({ ...a, [section.zone]: next }));
    buttons[next]?.focus();
  }

  protected onGridFocus(e: FocusEvent, section: ZoneSection): void {
    const list = e.currentTarget as HTMLElement;
    const buttons = Array.from(list.querySelectorAll<HTMLElement>('[data-card]'));
    const i = buttons.indexOf((e.target as HTMLElement).closest<HTMLElement>('[data-card]')!);
    if (i >= 0 && i !== this.active()[section.zone]) this.active.update((a) => ({ ...a, [section.zone]: i }));
  }

  /** OWN-038: select the card in the panel (desktop) or have the page open its card dialog (below 64rem). */
  protected press(card: OwnershipCard): void {
    const id = cardId(card);
    if (this.isDesktop()) {
      const changed = this.shownId() !== id || this.tab() !== 'card';
      this.selectedId.set(id);
      this.tab.set('card');
      // H-468 (10): tell screen-reader users where the result went (the panel updates silently otherwise).
      this.announce.emit(DETAIL_TEXT.showing(card.name));
      this.panelBody()?.nativeElement.scrollTo?.({ top: 0 });
      // Brief H-733 S6: the panel's card rises 4 px into place (no direction: any card can be picked).
      if (changed)
        afterNextRender(() => playEnter(this.panelBody()?.nativeElement.firstElementChild, { axis: 'y', shift: '4px' }), {
          injector: this.injector,
        });
      return;
    }
    this.cardOpened.emit(id);
  }

  // ---------------------------------------------------------------- panel tabs (OWN-111 (c))

  protected selectTab(tab: PanelTab, focus = false): void {
    // Brief H-733 S6: Card / Missing swap their content with a short fade (--dur-fast).
    if (tab !== this.tab())
      afterNextRender(() => playEnter(this.panelBody()?.nativeElement, { dur: '--dur-fast' }), { injector: this.injector });
    this.tab.set(tab);
    if (focus) afterNextRender(() => this.doc.getElementById(`deck-tab-${tab}`)?.focus(), { injector: this.injector });
  }

  protected onTabKey(e: KeyboardEvent): void {
    const order: PanelTab[] = ['card', 'missing'];
    const i = order.indexOf(this.tab());
    let next: PanelTab | null = null;
    if (e.key === 'ArrowRight') next = order[(i + 1) % 2];
    else if (e.key === 'ArrowLeft') next = order[(i + 1) % 2];
    else if (e.key === 'Home') next = 'card';
    else if (e.key === 'End') next = 'missing';
    if (next === null) return;
    e.preventDefault();
    this.selectTab(next, true);
  }
}
