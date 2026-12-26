import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';
import { Icon } from '../icon';

/**
 * A card picture with a count on it (Brief H-1101 §3, direction A; first used by "I own this deck", SPEC-005 OWN-175 (c)
 * to (e), H-1104). The shared count tag sits at the bottom right (a slate + at 0) and − at the bottom left; pressing the
 * card adds one, − takes one off. Presentational only: the host keeps the number, and its limits, and may ignore a press.
 * With OnPush and plain inputs, one press changes one tile.
 */
@Component({
  selector: 'app-card-count-tile',
  imports: [CardArt, CountBadge, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="face">
      <app-card-art
        [name]="name()"
        [state]="dimmed() ? 'none' : 'full'"
        [fill]="dimmed() ? 0 : 1"
        [imageUrl]="imageUrl()"
        [landscape]="landscape() ? true : null"
        decorative
      />
      <button type="button" class="hit" [attr.aria-label]="addLabel()" [attr.aria-disabled]="addDisabled() ? 'true' : null" (click)="press(add)"></button>
      <button type="button" class="minus" [attr.aria-label]="removeLabel()" [attr.aria-disabled]="removeDisabled() ? 'true' : null" (click)="press(remove)">
        <span class="minus-tag"><app-icon name="remove" /></span>
      </button>
      <span class="badge-slot">
        <!-- A new tag per count, so its bump plays again on each press. -->
        @for (c of [count()]; track c) {
          <app-count-badge [count]="c" [from]="1" [plus]="true" [bump]="pressed()" />
        }
      </span>
    </span>
    <span class="name">{{ name() }}<span class="visually-hidden sr-zero">, {{ spoken() }}</span></span>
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
    .name,
    .note {
      font-size: var(--font-size-xs);
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .name {
      font-weight: 600;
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
  readonly add = output<void>();
  readonly remove = output<void>();

  /** The tag bumps after a press, not when the tile first shows. */
  protected readonly pressed = signal(false);
  protected readonly spoken = computed(() => `${this.count().toLocaleString('en-US')} ${this.count() === 1 ? 'copy' : 'copies'}`);

  protected press(out: { emit(): void }): void {
    this.pressed.set(true);
    out.emit();
  }
}
