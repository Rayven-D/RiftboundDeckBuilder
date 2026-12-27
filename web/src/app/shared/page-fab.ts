import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, DestroyRef, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { fabDock } from './fab-dock';
import { Icon, IconName } from './icon';

/** Phones (below 40rem) collapse the button while scrolling down (COLL-094 c). */
const PHONE_QUERY = '(max-width: 40rem)';
/** Scroll distance that counts as a direction change, so tiny jitters don't toggle it. */
const SCROLL_SLOP = 8;
/** Brief H-245 D1: start measuring once the footer is within this distance below the viewport. */
const FOOTER_NEAR_MARGIN = '0px 0px 120px 0px';

/**
 * SPEC-007 COLL-094 / SPEC-005 OWN-094 (Brief H-175 F1…F7, RJ H-178 decisions 3, 4): the page's extended floating
 * button ("Add to your collection", "Import deck"). Fixed at the bottom right on the content edge, above the phone
 * tab bar; collapses to the icon on phones while scrolling down (the label stays in the DOM, so the accessible name
 * never changes). Place it right after the page header so Tab reaches it before the toolbar (F7).
 *
 * H-245 (Brief H-245 D1…D3, RJ 2026-11-25: it never overlaps the footer): while the footer is in reach the button
 * docks 16px above it. The offset lives in `--fab-dock` on <html> (px, 0 at rest) and is applied with the
 * `translate` property, which has no transition, so the button tracks the footer 1:1. While it exists,
 * `html.has-fab` reserves room for it above the footer (inside <main>) and lifts snack bars above it (styles.scss).
 *
 * The guided deck builder's Next (SPEC-006 DECK-173, H-2060) is this button with a `look`, no `popup` and `fold`. An
 * ancestor can move it in from the content's right edge with `--fab-offset`.
 */
@Component({
  selector: 'app-page-fab',
  imports: [Icon],
  host: { '(window:scroll)': 'onScroll()', '(window:resize)': 'scheduleDock()' },
  template: `
    <button
      #button
      type="button"
      class="page-fab"
      [class.step]="look() !== null"
      [class.outlined]="look() === 'outlined'"
      [class.collapsed]="collapsed() || fold()"
      [class.arriving]="arriving()"
      [class.menu-open]="expanded() === true"
      [attr.aria-haspopup]="popup()"
      [attr.aria-expanded]="expanded()"
      (click)="pressed.emit($event.detail === 0)"
      (animationend)="arriving.set(false)"
    >
      <app-icon [name]="icon()" />
      <span class="label"><span class="label-text">{{ label() }}</span></span>
    </button>
  `,
  styles: `
    :host { display: contents; }
    .page-fab {
      position: fixed;
      z-index: 15; /* above page content, below the header and tab bar (20) and every overlay (1000) */
      /* The content's right edge (H-788). COLL-094 (a) v0.25 (H-973): <main> centres in the column beside the sidebar,
         so the sidebar's current width (open, rail or collapsed; --sidebar-current on <html>) comes off the viewport. */
      right: calc(
        max(var(--content-gutter), (100% - var(--sidebar-current, 0px) - var(--content-max-width)) / 2) + var(--fab-offset, 0px)
      );
      bottom: var(--space-5);
      display: inline-flex;
      align-items: center;
      /* COLL-094 (l), H-1943: px gap and padding (24, 8 and 16 at normal text), so large text gets the room; a label on
         more lines makes the button taller, upwards from its place. */
      gap: 8px;
      min-height: var(--fab-size);
      max-width: calc(100% - 2 * var(--content-gutter));
      translate: 0 calc(-1 * var(--fab-dock, 0px)); /* H-245 D1: no transition, it tracks the footer */
      padding: 2px 24px 2px 16px;
      border: 0;
      /* Redesign B round 6 (RP-10, default, proposed): the 10px control corner, like every other control. */
      border-radius: var(--radius-control);
      background: var(--color-accent);
      color: var(--color-accent-contrast);
      font: inherit;
      font-size: var(--font-size-md);
      font-weight: 600;
      line-height: 1.25;
      text-align: start;
      box-shadow: var(--shadow-lift);
      cursor: pointer;
      /* Brief H-733 S11: its own group in a route change (styles.scss): it morphs between pages that both have one,
         and fades in (and out) with the page otherwise. */
      view-transition-name: page-fab;
      transition:
        background-color var(--dur-fast) var(--ease-out),
        transform var(--dur-fast) var(--ease-out),
        padding var(--dur-med) var(--ease-out),
        gap var(--dur-med) var(--ease-out);
    }
    /* Brief H-733 S11: the button fades in from 92% when it is created, 60 ms after the page. It often comes after the
       route change (it waits for the page's data), so this is its own animation, not the view transition's. */
    .page-fab.arriving { animation: fab-in var(--dur-med) var(--ease-enter) 60ms backwards; }
    .page-fab app-icon { flex: none; font-size: 24px; }
    /* S11: the label narrows and fades with the padding and gap (one --dur-med move), never leaving the layout in
       one frame; it stays in the accessibility tree (no display: none, no visibility: hidden). */
    .label {
      display: inline-block;
      max-width: 16rem;
      max-height: 8rem;
      padding-block: 2px; /* room for descenders inside the clip */
      overflow: hidden;
      transition:
        max-width var(--dur-med) var(--ease-out),
        max-height var(--dur-med) var(--ease-out),
        opacity var(--dur-med) var(--ease-out);
    }
    /* H-1943: the text keeps its own width, so the narrowing label only clips it and its lines never change. The most it
       may take: the page between its gutters, less 72px (padding, icon, gap) and 16px for a classic scrollbar. */
    .label-text {
      display: block;
      width: max-content;
      max-width: calc(100vw - 2 * var(--content-gutter) - 88px);
      overflow-wrap: break-word;
    }
    .page-fab:hover { background: var(--color-accent-hover); transform: translateY(-1px); }
    /* H-1898: raised, it keeps the pixel row it left, or a pointer there would drop and raise it on every frame (as
       H-1897 for the other buttons). The label clips itself, so the button needs no clipping of its own. */
    @media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
      .page-fab:hover:not(:active)::after {
        content: '';
        position: absolute;
        inset: 100% 0 -1px;
      }
      .page-fab.step:hover:not(:active)::after { inset: 100% -1px -2px; } /* from inside its edge */
    }
    /* DECK-173 (c), (d): both looks have a 1px edge, taken from the padding, so only the colours change between them. The
       icon points onward, after the words. The left padding and the gap (24 and 8px at normal text) give way to large
       text, so "Battlefields" fits on a line at 320px and 200%. */
    .page-fab.step {
      flex-direction: row-reverse;
      gap: clamp(4px, 24px - 1rem, 8px);
      padding: 1px 15px 1px calc(clamp(16px, 40px - 1rem, 24px) - 1px);
      border: 1px solid var(--color-accent);
      transition:
        background-color var(--dur-fast) var(--ease-out),
        border-color var(--dur-fast) var(--ease-out),
        color var(--dur-fast) var(--ease-out),
        transform var(--dur-fast) var(--ease-out),
        padding var(--dur-med) var(--ease-out),
        gap var(--dur-med) var(--ease-out);
    }
    .step .label-text { max-width: calc(100vw - 2 * var(--content-gutter) - 76px); }
    .page-fab.step:hover { border-color: var(--color-accent-hover); }
    .page-fab.outlined {
      border-color: var(--color-border-strong);
      background: var(--color-surface);
      color: var(--color-text);
    }
    .page-fab.outlined:hover {
      border-color: var(--color-border-strong);
      background: var(--color-surface-raised);
    }
    @media (forced-colors: active) {
      .page-fab.step,
      .page-fab.step:hover { border-color: ButtonBorder; }
    }
    /* SPEC-007 COLL-131 (b) (H-1106): while its Add menu is open, the menu draws the button as the 56 x 56 x above the
       scrim, in this button's place; this one steps out of sight (it keeps its layout, so the menu can measure it). */
    .page-fab.menu-open { visibility: hidden; }
    .page-fab:active { transform: translateY(0) scale(0.98); }
    @media (max-width: 40rem) {
      .page-fab {
        right: var(--content-gutter);
        bottom: calc(var(--tabbar-height) + var(--tabbar-border) + env(safe-area-inset-bottom) + var(--space-4));
      }
      /* Icon only: 56 x 56. The label is hidden visually but stays in the accessibility tree. */
      .page-fab.collapsed { gap: 0; padding: 2px 16px; }
      .page-fab.step.collapsed { padding: 1px 15px; }
      .page-fab.collapsed .label {
        max-width: 0;
        max-height: min(1.25em + 4px, 52px); /* one line, or the hidden lines would keep the button tall */
        opacity: 0;
      }
    }
    @keyframes fab-in {
      from { opacity: 0; transform: scale(0.92); }
    }
    @media (prefers-reduced-motion: reduce) {
      .page-fab.arriving { animation: none; }
      .page-fab,
      .label { transition: background-color var(--dur-fast) var(--ease-out); }
      .page-fab.step {
        transition:
          background-color var(--dur-fast) var(--ease-out),
          border-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .page-fab:hover, .page-fab:active { transform: none; }
    }
  `,
})
export class PageFab {
  readonly label = input.required<string>();
  readonly icon = input<IconName>('add');
  /** What the press opens: `dialog` (Import deck, Add deck), `menu` (Collection's Add menu, COLL-094 (f)) or nothing. */
  readonly popup = input<'dialog' | 'menu' | null>('dialog');
  /** DECK-173 (c): the button of a step, filled when the step is complete, with the icon after the label. null = as usual. */
  readonly look = input<'filled' | 'outlined' | null>(null);
  /** DECK-173 (e): keeps it folded on phones, also at the top (the search field has focus). */
  readonly fold = input(false);
  /** `aria-expanded` for a `menu` button (COLL-133 (c)); null leaves it off. True also hides the button (see styles). */
  readonly expanded = input<boolean | null>(null);
  /** Emits on a press: `true` when it came from the keyboard (Enter or Space: a click with `detail` 0), COLL-133 (b). */
  readonly pressed = output<boolean>();

  private readonly doc = inject(DOCUMENT);
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  protected readonly collapsed = signal(false);
  /** S11: plays its own arrival once, also inside a route's view transition (its live picture shows it). */
  protected readonly arriving = signal(false);
  private lastY = 0;

  /** True while the footer is near the viewport (no IntersectionObserver: always measure). */
  private footerNear = true;
  private frame = 0;
  private lastDock = -1;
  /** The page just changed size: a scroll event before the next frame is the browser holding its place, not the user. */
  private shifted = true;
  /** The page's height as last seen; read only for Next. */
  private height = 0;
  /** A scroll already took the new height into account, so the ResizeObserver's word about it is not news. */
  private counted = false;

  constructor() {
    // DECK-173 (e): the step became complete, so the full label is there when it's needed.
    effect(() => {
      if (this.look() === 'filled') this.collapsed.set(false);
    });

    const html = this.doc.documentElement;
    html.classList.add('has-fab');
    this.lastY = this.doc.defaultView?.scrollY ?? 0;
    this.arriving.set(!(this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true));

    const observers: { disconnect(): void }[] = [];
    afterNextRender(() => {
      const win = this.doc.defaultView;
      const footer = this.doc.querySelector('.site-footer');
      if (win && footer && typeof win.IntersectionObserver === 'function') {
        const io = new win.IntersectionObserver(
          (entries) => {
            this.footerNear = entries[entries.length - 1].isIntersecting;
            this.scheduleDock();
          },
          { rootMargin: FOOTER_NEAR_MARGIN },
        );
        io.observe(footer);
        observers.push(io);
      }
      if (win && typeof win.ResizeObserver === 'function') {
        // The footer's height changes when its text wraps; <main> growing (a list loading) moves the footer.
        const ro = new win.ResizeObserver(() => {
          if (this.counted) this.counted = false;
          else this.shifted = true;
          this.scheduleDock();
        });
        for (const target of [footer, this.doc.querySelector('.site-main')]) if (target) ro.observe(target);
        observers.push(ro);
      }
      this.scheduleDock();
    });

    inject(DestroyRef).onDestroy(() => {
      observers.forEach((o) => o.disconnect());
      if (this.frame) this.doc.defaultView?.cancelAnimationFrame(this.frame);
      html.classList.remove('has-fab');
      html.style.removeProperty('--fab-dock');
    });
  }

  /** The button element, so a dialog opened another way (a `?add=1` address) can return focus to it. */
  element(): HTMLButtonElement {
    return this.button().nativeElement;
  }

  /** Recompute the dock on the next animation frame, at most once per frame (Brief H-245 D1). */
  protected scheduleDock(): void {
    const win = this.doc.defaultView;
    if (!win || this.frame) return;
    this.frame = win.requestAnimationFrame(() => {
      this.frame = 0;
      if (this.shifted && this.look() !== null) this.height = this.doc.documentElement.scrollHeight;
      this.shifted = false; // scroll events come before this in a frame
      this.updateDock();
    });
  }

  private updateDock(): void {
    const win = this.doc.defaultView;
    const footer = this.doc.querySelector('.site-footer');
    let dock = 0;
    if (win && footer && this.footerNear) {
      // H-1004: the rest bottom edge is where the button is drawn now plus the dock it already has, in the same
      // viewport coordinates as the footer's box. (`clientHeight - bottom` was wrong on phones: with the URL bar hidden
      // <html>.clientHeight stays the small viewport while fixed elements sit at the visible bottom, so the dock came
      // out short by the URL bar's height and the button ran into the footer.)
      const restBottom = this.element().getBoundingClientRect().bottom + Math.max(0, this.lastDock);
      dock = fabDock(restBottom, footer.getBoundingClientRect().top);
      if (!Number.isFinite(dock)) dock = 0;
    }
    if (dock === this.lastDock) return;
    this.lastDock = dock;
    this.doc.documentElement.style.setProperty('--fab-dock', `${dock}px`);
  }

  /**
   * The page has another height than last time. Where something asked for the layout early, the browser has scrolled along
   * already, and that scroll event comes before the ResizeObserver (H-2078).
   */
  private resized(): boolean {
    const now = this.doc.documentElement.scrollHeight;
    this.counted = now !== this.height;
    this.height = now;
    return this.counted;
  }

  protected onScroll(): void {
    this.scheduleDock();
    const win = this.doc.defaultView;
    if (!win) return;
    // RJ 2026-12-10: an open dialog or menu blocks scrolling (the CDK pins <html> and scrollY reads 0), and puts the
    // position back when it closes. Neither jump is the user scrolling: keep the + (or the label) and the reference
    // point as they were, so the button never expands under the Add menu or after it closes.
    if (this.doc.documentElement.classList.contains('cdk-global-scrollblock')) return;
    const y = win.scrollY;
    const phone = win.matchMedia?.(PHONE_QUERY).matches ?? false;
    if (!phone || y <= 0) {
      this.collapsed.set(false);
    } else if (this.look() !== null && (this.shifted || this.resized())) {
      // DECK-173 (e): only the user's own scrolling folds Next; the reference point follows the page.
    } else if (y > this.lastY + SCROLL_SLOP) {
      this.collapsed.set(true);
    } else if (y < this.lastY - SCROLL_SLOP) {
      this.collapsed.set(false);
    } else {
      return; // within the slop: keep the reference point
    }
    this.lastY = y;
  }
}
