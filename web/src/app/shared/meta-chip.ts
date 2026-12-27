import { Component, input } from '@angular/core';
import { Icon, IconName } from './icon';

/**
 * SPEC-005 OWN-170 (b), (c) / Brief No Middle Dot §2 (H-1212): the meta chip. A small, non-interactive, neutral-tint
 * label for a count or a short qualifier after a label ("Missing" [32 copies], "Main Deck" [37 / 40]). It replaced the
 * `·` separator (RJ 2026-12-11, idea B). Muted 12 px text, weight 600, fully round, never on card art.
 *
 * Screen readers: a transparent ", " leads the text (input `lead`, default on, `.lead`, in inline flow, selection off). Its
 * comma is spoken and its space is the visual gap (about 8 px), so a wrapped chip starts at 0 (H-1219) and "Missing" + chip
 * is read "Missing, 32 copies". The chip box (`.mc`) is plain `display: inline`, because Chrome adds a space after an
 * inline-flex or inline-block box ("39 cards , 38 available"). The host is inline too, and the label sits in inline flow
 * (`.chip-row`). Turn the lead off when the chip comes first or a spoken text already exists (then set
 * `aria-hidden` on the chip). Contrast of the muted text on the chip (Brief §2, measured 2026-12-11): at least 4.58
 * on bg, surface, raised and dialog in both themes. Forced colours: a CanvasText border.
 */
@Component({
  selector: 'app-meta-chip',
  imports: [Icon],
  template: `@if (lead()) {<span class="visually-hidden lead">{{ ', ' }}</span>} @else {<span class="gap"></span>}<span class="mc">@if (icon(); as i) {<app-icon [name]="i" />}<span class="t">{{ text() }}</span></span>`,
  host: { class: 'meta-chip' },
  styles: `
    :host {
      display: inline;
    }
    .lead,
    .gap {
      white-space: normal;
    }
    .gap {
      word-spacing: 5px;
    }
    .lead {
      position: static;
      width: auto;
      height: auto;
      overflow: visible;
      clip-path: none;
      color: transparent;
      user-select: none;
    }
    .gap::before {
      content: ' ';
    }
    .mc {
      /* Inline (above), except where a narrow host makes the chip one box that wraps only when it is wider than its line:
         the Add cards tile (H-1748). There the chip is last, so no space is added after it. */
      display: var(--meta-chip-display, inline);
      max-width: 100%;
      box-sizing: border-box;
      box-decoration-break: clone;
      -webkit-box-decoration-break: clone;
      padding: 1px var(--space-2);
      border-radius: var(--radius-pill);
      background: var(--color-chip-bg);
      color: var(--color-text-muted);
      font-family: var(--font-sans);
      font-size: var(--font-size-xs);
      font-weight: 600;
      font-stretch: normal;
      letter-spacing: normal;
      text-transform: none;
      line-height: 1.4;
      font-variant-numeric: tabular-nums;
      white-space: var(--meta-chip-white-space, nowrap);
      vertical-align: baseline;
    }
    app-icon {
      font-size: 14px;
      vertical-align: middle;
      margin-inline-end: 2px;
    }
    @media (forced-colors: active) {
      .mc {
        border: 1px solid CanvasText;
      }
    }
  `,
})
export class MetaChip {
  readonly text = input.required<string>();
  readonly icon = input<IconName | null>(null);
  readonly lead = input(true);
}
