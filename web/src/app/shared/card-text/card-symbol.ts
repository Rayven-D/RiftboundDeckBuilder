import { Component, computed, inject, input } from '@angular/core';
import { CARD_SYMBOLS } from './card-symbols';
import type { AnySymbol, SymbolName } from './symbol-art.types';

interface Drawing {
  viewBox: string;
  shapes: readonly { d: string; fill: string }[];
  /** A rune's disc color. */
  disc?: string;
  rainbow?: AnySymbol;
  /** An energy circle's number. */
  number?: string;
}

const INK = 'currentColor';
let nextId = 0;

/**
 * SYM-026 / Brief H-1791 §6: one symbol, drawn in the text around it. Its middle is half the height of the capital
 * letters, its height `--symbol-h` em (1.2 in card text) or a fixed `--symbol-size` (filters), its width follows the
 * shape. Decorative: the host gives the hidden word or a visible name. Draws nothing without the symbols
 * (CARD_SYMBOLS); the host then shows today's look.
 */
@Component({
  selector: 'app-card-symbol',
  template: `@if (drawing(); as v) {<svg aria-hidden="true" focusable="false" [attr.viewBox]="v.viewBox">
    @if (v.rainbow; as r) {
      <defs>
        @for (line of r.vectors; track $index) {
          <linearGradient [attr.id]="id + $index" gradientUnits="userSpaceOnUse" [attr.x1]="line.x1" [attr.y1]="line.y1" [attr.x2]="line.x2" [attr.y2]="line.y2">
            @for (stop of r.stops; track $index) {
              <stop [attr.offset]="stop.offset" [attr.stop-color]="stop.color" />
            }
          </linearGradient>
        }
      </defs>
    }
    @if (v.disc) {
      <circle class="disc" cx="12" cy="12" r="12" [attr.fill]="v.disc" />
    }
    @for (s of v.shapes; track $index) {
      <path [class.cut]="v.number" [attr.d]="s.d" [attr.fill]="s.fill" />
    }
    @if (v.number) {
      <circle class="ring" cx="12" cy="12" r="11.25" fill="none" />
      <path class="number" [attr.d]="v.number" fill="none" />
    }
  </svg>}`,
  styles: `
    svg {
      --size: var(--symbol-size, calc(var(--symbol-h, 1.2) * 1em));
      height: var(--size);
      width: auto;
      /* The first value is for browsers without the cap unit. */
      vertical-align: calc(0.35em - var(--size) / 2);
      vertical-align: calc(0.5cap - var(--size) / 2);
    }
    /* The holes in Legend, Gear and Battlefield, and the number in an energy circle. */
    path {
      fill-rule: evenodd;
    }
    /* Everything in the (forced) text color: a rune without its disc, an energy circle as an outline. */
    @media (forced-colors: active) {
      .disc,
      path.cut {
        fill: none;
      }
      path {
        fill: currentColor;
      }
      .ring {
        stroke: currentColor;
        stroke-width: 1.5;
      }
    }
  `,
})
export class CardSymbolIcon {
  /** A symbol, or an energy number from 0 to 99. */
  readonly draw = input.required<SymbolName | number>();
  /** One color, the text's: inside a tag, or the any rune on a Power chip. */
  readonly plain = input(false);

  private readonly symbols = inject(CARD_SYMBOLS);
  /** SVG gradients are found by id, so each symbol has its own. */
  protected readonly id = `card-symbol-${nextId++}-`;

  protected readonly drawing = computed((): Drawing | null => {
    const set = this.symbols();
    if (!set) return null;
    const draw = this.draw();
    if (typeof draw === 'number') {
      const { cut, number } = set.energy(draw);
      return { viewBox: '0 0 24 24', shapes: [{ d: cut, fill: INK }], number };
    }
    const plain = this.plain();
    if (draw === 'any') {
      const any = set.art.any;
      const shapes = any.paths.map((p) => ({ d: p.d, fill: plain ? INK : `url(#${this.id}${p.vector})` }));
      return { viewBox: any.viewBox, shapes, rainbow: plain ? undefined : any };
    }
    const symbol = set.art[draw];
    if ('mark' in symbol) {
      return plain
        ? { viewBox: symbol.markBox, shapes: symbol.mark.map((p) => ({ d: p.d, fill: INK })) }
        : { viewBox: '0 0 24 24', shapes: symbol.mark.map((p) => ({ d: p.d, fill: p.fill ?? '#ffffff' })), disc: symbol.disc };
    }
    return { viewBox: symbol.viewBox, shapes: symbol.paths.map((p) => ({ d: p.d, fill: plain ? INK : (p.fill ?? INK) })) };
  });
}
