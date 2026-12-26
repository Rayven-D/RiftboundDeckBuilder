import { Component, Injector, afterNextRender, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { Icon } from '../icon';
import { type PriceRange, priceActive, rangeText } from './price-filter';
import { PriceSlider } from './price-slider';

/** COLL-142 (b): the toggle's visible label and the line shown while no range is set. */
export const NO_PRICE_TOGGLE = 'Include cards with no price info';
export const NO_RANGE_NOTE = 'Cards with no price info show until you set a range.';

/**
 * SPEC-007 COLL-142 (a), (b) (H-1733, Brief H-1733 §2, §3): the "Price" heading with the range as text, the slider, the
 * no-price toggle and its note; the content of the desktop panel and of the Filters sheet's section (`sheet`).
 */
@Component({
  selector: 'app-price-filter',
  imports: [Icon, PriceSlider],
  host: { '[class.sheet]': 'sheet()' },
  template: `
    <div class="head">
      @if (sheet()) {
        <h3>Price</h3>
      } @else {
        <span class="title">Price</span>
      }
      <span class="text">{{ text() }}</span>
    </div>
    <div class="slider">
      @defer (on immediate) {
        <app-price-slider [range]="current()" (live)="draft.set($event)" (rangeChange)="move($event)" />
      } @placeholder {
        <div class="slider-space"></div>
      }
    </div>
    <button
      type="button"
      role="checkbox"
      class="toggle"
      [class.toggle--on]="current().noPrice"
      [attr.aria-checked]="current().noPrice"
      (click)="toggle()"
    >
      @if (sheet()) {
        @if (current().noPrice) {
          <app-icon name="check" />
        }
      } @else {
        <span class="box" aria-hidden="true">
          @if (current().noPrice) {
            <app-icon name="check" />
          }
        </span>
      }
      {{ toggleText }}
    </button>
    <!-- H-2133: hidden, not gone, so the slider stays under the finger that moves it. -->
    <p class="note" [style.visibility]="active() ? 'hidden' : null">{{ note }}</p>
  `,
  styles: `
    :host {
      display: block;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--space-2);
    }
    .title {
      font-size: var(--font-size-sm);
      font-weight: 600;
    }
    h3 {
      margin: 0;
      font-size: var(--font-size-md);
    }
    .text {
      margin-left: auto;
      font-size: var(--font-size-sm);
      font-variant-numeric: tabular-nums;
    }
    /* The strip runs over the 16 px side padding; its space is kept while the slider loads (64 px). */
    .slider {
      height: 64px;
      margin: var(--space-1) calc(-1 * var(--space-4)) var(--space-1);
    }
    .toggle {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      width: 100%;
      min-height: 44px;
      padding: 0;
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: var(--color-text);
      font: inherit;
      font-size: var(--font-size-sm);
      text-align: start;
      cursor: pointer;
    }
    .box {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      border: 2px solid var(--color-border-strong);
      border-radius: 3px;
      font-size: 14px;
    }
    .toggle--on .box {
      border-color: var(--color-accent);
      background: var(--color-accent);
      color: var(--color-accent-contrast);
    }
    /* In the sheet the toggle is a chip like "Include rules text". */
    :host(.sheet) .toggle {
      display: inline-flex;
      justify-content: center;
      gap: var(--space-1);
      width: auto;
      padding: 0 var(--space-3);
      border: 1px solid var(--color-border-strong);
      background: var(--color-surface-raised);
    }
    :host(.sheet) .toggle app-icon {
      font-size: 16px;
    }
    :host(.sheet) .toggle--on {
      border-color: var(--color-accent);
      background: var(--color-accent);
      color: var(--color-accent-contrast);
    }
    .note {
      margin: var(--space-1) 0 0;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    @media (forced-colors: active) {
      .toggle--on .box,
      :host(.sheet) .toggle--on {
        border: 2px solid CanvasText;
      }
    }
  `,
})
export class PriceFilterBody {
  readonly range = input.required<PriceRange>();
  /** In the phone Filters sheet (h3 heading, the toggle as a chip). */
  readonly sheet = input(false);
  readonly rangeChange = output<PriceRange>();

  private readonly injector = inject(Injector);
  /** The range with every change made here, also those the host hasn't handed back yet (see `PriceSlider`). */
  protected readonly current = linkedSignal(() => this.range());
  /** The range while a handle is dragged: only the text follows it. */
  protected readonly draft = signal<PriceRange | null>(null);
  protected readonly text = computed(() => rangeText(this.draft() ?? this.current()));
  protected readonly active = computed(() => priceActive(this.current()));
  protected readonly toggleText = NO_PRICE_TOGGLE;
  protected readonly note = NO_RANGE_NOTE;

  protected toggle(): void {
    this.change({ ...this.current(), noPrice: !this.current().noPrice });
  }

  /** The slider moves the ends only; the toggle may have changed since it was last drawn. */
  protected move(r: PriceRange): void {
    this.change({ ...this.current(), min: r.min, max: r.max });
  }

  private change(r: PriceRange): void {
    this.current.set(r);
    this.rangeChange.emit(r);
    afterNextRender(() => this.current.set(this.range()), { injector: this.injector });
  }
}
