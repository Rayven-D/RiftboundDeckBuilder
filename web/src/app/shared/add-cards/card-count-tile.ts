import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';

/**
 * A card picture with a count on it (Brief H-1101 §3, direction A; first used by "I own this deck", SPEC-005 OWN-175 (c)
 * to (e), H-1104). The shared count tag sits at the bottom right (a slate + at 0) and − at the bottom left; pressing the
 * card adds one, − takes one off. Presentational only: the host keeps the number, and its limits, and may ignore a press.
 * With OnPush and plain inputs, one press changes one tile.
 * The Set checklist (SPEC-014 SEARCH-076, H-1101) adds, each off by default: the card number under the picture with "Own 3",
 * no name, the variant chip, no − at 0, the limit's text on the picture and the No. box's ring.
 */
@Component({
  selector: 'app-card-count-tile',
  imports: [CardArt, CountBadge, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="face" [class.face--ringed]="ringed()">
      <app-card-art
        [name]="name()"
        [state]="dimmed() ? 'none' : 'full'"
        [fill]="dimmed() ? 0 : 1"
        [imageUrl]="imageUrl()"
        [landscape]="landscape() ? true : null"
        [variant]="variant()"
        [recordTypes]="recordTypes()"
        badge
        decorative
      />
      <button
        #hit
        type="button"
        class="hit"
        [attr.aria-label]="addLabel()"
        [attr.aria-disabled]="addDisabled() ? 'true' : null"
        [attr.aria-describedby]="help() ? helpId() : null"
        (click)="press(add)"
      ></button>
      @if (!minusFromOne() || count() > 0) {
        <button type="button" class="minus" [attr.aria-label]="removeLabel()" [attr.aria-disabled]="removeDisabled() ? 'true' : null" (click)="take($event)">
          <span class="minus-tag"><app-icon name="remove" /></span>
        </button>
      }
      @if (help(); as h) {
        <span class="help" [id]="helpId()">{{ h }}</span>
      }
      <span class="badge-slot">
        <!-- A new tag per count, so its bump plays again on each press. -->
        @for (c of [count()]; track c) {
          <app-count-badge [count]="c" [from]="1" [plus]="true" [bump]="pressed()" />
        }
      </span>
    </span>
    @if (number(); as no) {
      <span class="number"><span class="no">{{ no }}</span>@if (own() > 0) {<span class="own"><span class="visually-hidden sr-zero">, </span>Own {{ own().toLocaleString('en-US') }}</span>}@if (said(); as text) {<span class="visually-hidden sr-zero">, {{ text }}</span>}</span>
      @if (nameShown()) {
        <span class="name">{{ name() }}</span>
      }
    } @else {
      <span class="name">{{ name() }}<span class="visually-hidden sr-zero">, {{ spoken() }}</span></span>
    }
    @if (note(); as n) {
      <span class="note">{{ n }}</span>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .face {
      position: relative;
      display: block;
      margin-bottom: 2px;
      border-radius: var(--radius-md);
    }
    /* SEARCH-077: an outline, so no tile moves. */
    .face--ringed {
      outline: 3px solid var(--color-accent);
      outline-offset: 1px;
    }
    .hit {
      position: absolute;
      inset: 0;
      z-index: 1;
      width: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: transparent;
      cursor: pointer;
      touch-action: manipulation;
      -webkit-touch-callout: none;
    }
    .hit:active:not([aria-disabled='true']) {
      background: rgb(0 0 0 / 18%);
    }
    @media (hover: hover) {
      .hit:hover:not([aria-disabled='true']) {
        box-shadow: inset 0 0 0 2px var(--color-accent);
      }
    }
    .hit[aria-disabled='true'],
    .minus[aria-disabled='true'] {
      cursor: default;
    }
    .hit:focus-visible,
    .minus:focus-visible {
      outline: 3px solid var(--color-focus);
      outline-offset: 2px;
    }
    /* The count tag never takes a press. */
    .badge-slot {
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
    }
    .minus {
      position: absolute;
      bottom: 0;
      left: 0;
      z-index: 3;
      display: flex;
      align-items: flex-end;
      width: 44px;
      height: 44px;
      margin: 0;
      padding: 0 0 4px 4px;
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      cursor: pointer;
      touch-action: manipulation;
    }
    .minus[aria-disabled='true'] .minus-tag {
      opacity: 0.5;
    }
    /* The count tag's shape (count-badge.ts) in its slate fill. */
    .minus-tag {
      --slant: 7px;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      isolation: isolate;
      width: 36px;
      height: 1.5rem;
      background: #ffffff;
      clip-path: polygon(var(--slant) 0, 100% 0, calc(100% - var(--slant)) 100%, 0 100%);
      color: #ffffff;
      font-size: 16px;
    }
    .minus-tag::before {
      content: '';
      position: absolute;
      inset: 1.5px;
      z-index: -1;
      background: #1d2126;
      clip-path: inherit;
    }
    @media (max-width: 40rem) {
      .minus-tag {
        height: 1.625rem;
      }
    }
    /* SEARCH-076: the limit's text on the picture's bottom edge, with room under it for − and the tag (they stay on top). */
    .help {
      position: absolute;
      inset: auto 0 0;
      z-index: 2;
      padding: var(--space-1) var(--space-2) calc(1.625rem + 10px);
      border-radius: 0 0 var(--radius-md) var(--radius-md);
      background: var(--lock-scrim);
      color: #ffffff;
      font-size: var(--font-size-xs);
      line-height: 1.3;
      pointer-events: none;
    }
    .number {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      column-gap: 6px;
      line-height: 1.3;
    }
    .no {
      font-size: var(--font-size-sm);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .own {
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    .name,
    .note {
      font-size: var(--font-size-xs);
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .name {
      font-weight: 600;
    }
    /* SEARCH-078 (b), H-1846: after a number (Your list) only the number is bold. */
    .number + .name {
      font-weight: 400;
    }
    .note {
      color: var(--color-text-muted);
    }
    @media (forced-colors: active) {
      .minus-tag {
        border: 1px solid ButtonText;
        background: ButtonFace;
        clip-path: none;
        color: ButtonText;
      }
      .minus-tag::before {
        display: none;
      }
    }
  `,
})
export class CardCountTile {
  /** The full name under the picture; it wraps and is never cut. */
  readonly name = input.required<string>();
  readonly count = input.required<number>();
  readonly imageUrl = input<string | null>(null);
  readonly landscape = input(false);
  /** One muted line under the name. */
  readonly note = input<string | null>(null);
  /** The picture is dimmed (the tag's + says the same without colour). */
  readonly dimmed = input(false);
  /** "Add 1 Ion Arc": the card button's name. */
  readonly addLabel = input.required<string>();
  /** "Remove 1 Ion Arc": the − button's name. */
  readonly removeLabel = input.required<string>();
  /** `aria-disabled`: the button stays focusable and its press still reaches the host. */
  readonly addDisabled = input(false);
  readonly removeDisabled = input(false);
  /** The card's number, shown first under the picture; the name then only shows with `nameShown`. */
  readonly number = input<string | null>(null);
  readonly nameShown = input(true);
  /** "Own 3" after the number, from 1. */
  readonly own = input(0);
  /** Hidden text after the number: how many are picked ("2 on your list"). */
  readonly said = input<string | null>(null);
  /** No − at 0. When its press takes the last copy, the focus it had goes to the card's button. */
  readonly minusFromOne = input(false);
  /** A text on the picture's bottom edge that also describes the card's button. */
  readonly help = input<string | null>(null);
  readonly helpId = input<string | null>(null);
  readonly ringed = input(false);
  /** The variant chip above the tag (COLL-135). */
  readonly variant = input<string | null>(null);
  readonly recordTypes = input<readonly string[] | null>(null);
  readonly add = output<void>();
  readonly remove = output<void>();

  private readonly hit = viewChild.required<ElementRef<HTMLButtonElement>>('hit');

  /** The tag bumps after a press, not when the tile first shows. */
  protected readonly pressed = signal(false);
  protected readonly spoken = computed(() => `${this.count().toLocaleString('en-US')} ${this.count() === 1 ? 'copy' : 'copies'}`);

  /** The −: it leaves with the last copy, so its focus moves to the card's button first. */
  protected take(e: Event): void {
    const last = this.minusFromOne() && this.count() <= 1 && !this.removeDisabled();
    if (last && document.activeElement === e.currentTarget) this.hit().nativeElement.focus({ preventScroll: true });
    this.press(this.remove);
  }

  protected press(out: { emit(): void }): void {
    this.pressed.set(true);
    out.emit();
  }
}
