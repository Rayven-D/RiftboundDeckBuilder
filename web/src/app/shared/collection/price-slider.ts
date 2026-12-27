import { ChangeDetectorRef, Component, ElementRef, Injector, afterNextRender, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import {
  LAST_STOP,
  PRICE_STOPS,
  type PriceRange,
  handleText,
  highIndex,
  lowIndex,
  moveHandle,
  nearestHandle,
  samePrice,
} from './price-filter';

type Handle = 'low' | 'high';

/** Brief H-1733 §1: the first and last stop are this far from the strip's edges. */
const INSET = 35;
/** A touch on the track that moves further than this is a swipe, not a tap. */
const TAP_SLOP = 10;

/**
 * SPEC-007 COLL-142 (a), (f) (H-1733, Brief H-1733 §1): the price range slider, two native range inputs whose values
 * are stop indexes. The inputs give the keyboard, focus and screen reader behaviour; the track and handles are drawn
 * and moved by the pointer code here, so the strip is `role="presentation"`: a tap on it is a pointer shortcut. `live`
 * follows a drag (the range text); `rangeChange` fires when a handle is released, a tap on the track moves one or a
 * key moves one. Loaded with `@defer` (`app-price-filter`).
 */
@Component({
  selector: 'app-price-slider',
  template: `
    <div role="group" aria-label="Price">
      <div
        class="strip"
        role="presentation"
        [class.strip--dragging]="dragging()"
        [style.--lo]="lo() / last"
        [style.--hi]="hi() / last"
        (click)="onTrackClick($event)"
        (pointerdown)="onTrackDown($event)"
        (pointerup)="onTrackUp($event)"
        (pointercancel)="press = null"
      >
        <span class="track" aria-hidden="true"></span>
        <span class="range" aria-hidden="true"></span>
        @for (h of handles; track h) {
          <!-- H-1747: min, max and value are all property bindings: Angular sets those in this order, but attr. bindings
               after them, and the browser would cut a new value to the old min or max. -->
          <input
            type="range"
            step="1"
            [class]="'input input--' + h"
            [attr.data-handle]="h"
            [min]="'' + (h === 'low' ? 0 : lo() + 1)"
            [max]="'' + (h === 'low' ? hi() - 1 : last)"
            [value]="'' + (h === 'low' ? lo() : hi())"
            [attr.aria-label]="h === 'low' ? 'Lowest price' : 'Highest price'"
            [attr.aria-valuetext]="spoken(h)"
            (keydown)="onKey()"
            (input)="onInput(h, $event)"
            (change)="commit()"
          />
          <span
            [class]="'hit hit--' + h"
            [attr.data-handle]="h"
            aria-hidden="true"
            (pointerdown)="onDown(h, $event)"
            (pointermove)="onMove($event)"
            (pointerup)="onUp($event)"
            (pointercancel)="onCancel($event)"
            (touchstart)="$event.stopPropagation()"
            (touchmove)="$event.stopPropagation()"
          ></span>
          <span [class]="'dot dot--' + h" [class.dot--active]="dragging() === h" aria-hidden="true"></span>
        }
      </div>
    </div>
    <div class="scale" aria-hidden="true">
      @for (s of scale; track s.text) {
        <span [style.--at]="s.at">{{ s.text }}</span>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      height: 64px;
    }
    .strip {
      --xl: calc(35px + (100% - 70px) * var(--lo));
      --xh: calc(35px + (100% - 70px) * var(--hi));
      position: relative;
      height: 44px;
      cursor: pointer;
      touch-action: pan-y;
      user-select: none;
    }
    .track,
    .range {
      position: absolute;
      top: 20px;
      height: 4px;
      border-radius: 2px;
      pointer-events: none;
    }
    .track {
      right: 33px;
      left: 33px;
      background: var(--color-border-strong);
    }
    .range {
      top: 19px;
      left: var(--xl);
      width: calc(var(--xh) - var(--xl));
      height: 6px;
      background: var(--color-accent);
    }
    /* One 44 x 44 target per handle; two that would overlap shift apart and meet at the midpoint. */
    .input,
    .hit {
      position: absolute;
      top: 0;
      width: 44px;
      height: 44px;
      margin: 0;
      padding: 0;
    }
    .input--low,
    .hit--low {
      left: min(calc(var(--xl) - 22px), calc((var(--xl) + var(--xh)) / 2 - 44px));
    }
    .input--high,
    .hit--high {
      left: max(calc(var(--xh) - 22px), calc((var(--xl) + var(--xh)) / 2));
    }
    .input {
      opacity: 0;
      pointer-events: none;
    }
    .hit {
      z-index: 2;
      cursor: grab;
      touch-action: none;
    }
    .dot {
      position: absolute;
      top: 13px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: var(--color-accent);
      box-shadow: 0 0 0 2px var(--color-surface);
      pointer-events: none;
      transform: translateX(-50%);
      transition: left 80ms var(--ease-out);
    }
    .dot--low {
      left: var(--xl);
    }
    .dot--high {
      left: var(--xh);
    }
    .strip--dragging .dot,
    .strip--dragging .range {
      transition: none;
    }
    .range {
      transition:
        left 80ms var(--ease-out),
        width 80ms var(--ease-out);
    }
    @media (hover: hover) and (pointer: fine) {
      .hit:hover + .dot {
        box-shadow:
          0 0 0 2px var(--color-surface),
          0 0 0 8px color-mix(in srgb, var(--color-accent) 16%, transparent);
      }
    }
    .hit:active + .dot,
    .dot--active {
      z-index: 1;
      box-shadow:
        0 0 0 2px var(--color-surface),
        0 0 0 8px color-mix(in srgb, var(--color-accent) 24%, transparent) !important;
    }
    .input--low:focus-visible + .hit + .dot,
    .input--high:focus-visible + .hit + .dot {
      outline: 2px solid var(--color-focus);
      outline-offset: 2px;
    }
    .scale {
      position: relative;
      height: 16px;
      margin-top: 4px;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
      line-height: 16px;
    }
    .scale span {
      position: absolute;
      left: calc(35px + (100% - 70px) * var(--at));
      white-space: nowrap;
      transform: translateX(-50%);
    }
    @media (prefers-reduced-motion: reduce) {
      .dot,
      .range {
        transition: none;
      }
    }
    @media (forced-colors: active) {
      .track {
        border: 1px solid CanvasText;
      }
      .range,
      .dot {
        forced-color-adjust: none;
        background: Highlight;
      }
      .input--low:focus-visible + .hit + .dot,
      .input--high:focus-visible + .hit + .dot {
        outline-color: CanvasText;
      }
    }
  `,
})
export class PriceSlider {
  readonly range = input.required<PriceRange>();
  /** The range while a handle is being moved; null = no move in progress. */
  readonly live = output<PriceRange | null>();
  readonly rangeChange = output<PriceRange>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly changes = inject(ChangeDetectorRef);
  private readonly injector = inject(Injector);
  /**
   * The range as last committed here or set by the host. The host's new `range` only arrives with the next change
   * detection: on a slow device more keys come before it, and one read from the old range would undo the last move.
   * After that change detection the host's range counts again, whatever it is.
   */
  private readonly current = linkedSignal(() => this.range());
  private readonly draft = signal<PriceRange | null>(null);
  protected readonly dragging = signal<Handle | null>(null);
  private drag: { id: number; handle: Handle; offset: number } | null = null;
  /** The touch on the bare track that may become a tap. */
  protected press: { id: number; x: number; y: number } | null = null;

  protected readonly handles: readonly Handle[] = ['low', 'high'];
  protected readonly last = LAST_STOP;
  /** The scale isn't even, so five labels sit at their stops. */
  protected readonly scale = [
    ['$0', 0],
    ['$1', PRICE_STOPS.indexOf(100)],
    ['$10', PRICE_STOPS.indexOf(1000)],
    ['$100', PRICE_STOPS.indexOf(10000)],
    ['$1,000+', LAST_STOP],
  ].map(([text, i]) => ({ text: text as string, at: (i as number) / LAST_STOP }));

  private readonly shown = computed(() => this.draft() ?? this.current());
  protected readonly lo = computed(() => lowIndex(this.shown()));
  protected readonly hi = computed(() => highIndex(this.shown()));

  protected spoken(handle: Handle): string {
    return handleText(this.shown(), handle);
  }

  private setDraft(r: PriceRange | null): void {
    this.draft.set(r);
    this.live.emit(r);
  }

  protected onInput(handle: Handle, e: Event): void {
    this.setDraft(moveHandle(this.shown(), handle, Number((e.target as HTMLInputElement).value)));
  }

  /**
   * Before the browser handles a key: it counts from the input's value, between its min and max, so those must show
   * every earlier change, drawn or not. Taps and drags don't use them and keep the normal redraw.
   */
  protected onKey(): void {
    this.changes.detectChanges();
  }

  /** A release, a tap or a key: the new range goes to the host once. */
  protected commit(): void {
    const next = this.draft();
    if (!next) return;
    const changed = !samePrice(next, this.current());
    this.current.set(next);
    this.setDraft(null);
    if (!changed) return;
    this.rangeChange.emit(next);
    afterNextRender(() => this.current.set(this.range()), { injector: this.injector });
  }

  // ---------------------------------------------------------------- pointer

  private strip(): DOMRect {
    return this.host.querySelector<HTMLElement>('.strip')!.getBoundingClientRect();
  }

  private stopX(index: number): number {
    const r = this.strip();
    return r.left + INSET + ((r.width - 2 * INSET) * index) / LAST_STOP;
  }

  private stopAt(x: number): number {
    const r = this.strip();
    const step = (r.width - 2 * INSET) / LAST_STOP;
    if (step <= 0) return 0;
    return Math.max(0, Math.min(LAST_STOP, Math.round((x - r.left - INSET) / step)));
  }

  protected onDown(handle: Handle, e: PointerEvent): void {
    if (this.drag || e.button > 0) return;
    e.preventDefault();
    this.host.querySelector<HTMLInputElement>(`input[data-handle="${handle}"]`)?.focus({ preventScroll: true });
    try {
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      // the pointer is already gone
    }
    // A shifted target is pressed off the handle's centre: the handle must not jump to the finger.
    const index = handle === 'low' ? this.lo() : this.hi();
    this.drag = { id: e.pointerId, handle, offset: e.clientX - this.stopX(index) };
    this.dragging.set(handle);
  }

  protected onMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.setDraft(moveHandle(this.shown(), d.handle, this.stopAt(e.clientX - d.offset)));
  }

  protected onUp(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    this.drag = null;
    this.dragging.set(null);
    this.commit();
  }

  /** A cancelled drag returns to where it started. */
  protected onCancel(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    this.drag = null;
    this.dragging.set(null);
    this.setDraft(null);
  }

  /** A mouse press on the bare track. A touch or pen tap is done at its `pointerup`; its click, if one comes, is ignored. */
  protected onTrackClick(e: MouseEvent): void {
    const type = (e as PointerEvent).pointerType;
    if (type === 'touch' || type === 'pen' || !this.bare(e)) return;
    this.moveNearest(e.clientX);
  }

  /**
   * A touch or pen tap on the bare track, by pointer events: after a handle was dragged by touch, Chromium sends no
   * click for the next tap. A swipe is cancelled by the browser (it scrolls the sheet) or moves too far, so it changes
   * nothing.
   */
  protected onTrackDown(e: PointerEvent): void {
    const tap = e.isPrimary && e.pointerType !== 'mouse' && this.bare(e);
    this.press = tap ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  }

  protected onTrackUp(e: PointerEvent): void {
    const p = this.press;
    if (!p || e.pointerId !== p.id) return;
    this.press = null;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP) return;
    this.moveNearest(e.clientX);
  }

  private bare(e: Event): boolean {
    return !(e.target as HTMLElement).closest('.hit, .input');
  }

  private moveNearest(x: number): void {
    const index = this.stopAt(x);
    this.setDraft(moveHandle(this.shown(), nearestHandle(this.shown(), index), index));
    this.commit();
  }
}
