import { Component, input, output } from '@angular/core';
import type { MarkKind } from '@shared/marks';
import { CountBadge } from '../collection/count-badge';
import { CardArt } from '../deck/card-art';

/** The printing the strip shows; the scan screen's `ScanPrinting` fits. */
export interface ScanStripPrinting {
  readonly printingId: string;
  readonly name: string;
  readonly code: string;
  /** The variant's label when not the base printing ("Alt Art"), else null. */
  readonly variantLabel: string | null;
  readonly imageUrl: string | null;
  /** Battlefields (landscape cards). */
  readonly landscape: boolean;
  readonly variant: string;
  readonly recordTypes: readonly string[] | null;
}

/**
 * `app-scan-strip-card` (SPEC-020 SCAN-116 to SCAN-130; Brief H-2000 §4): the scan screen's card strip: the art, the name,
 * the code and the count tag in the strip's dark frame, plain data in, no services, so Home can show it too. The scan
 * screen fills the slots: the price (`.strip-price`, under the code), then "Not right?" and the countdown's bar. The
 * entrance, the Foil tab and every timer stay in the scan screen.
 */
@Component({
  // An attribute, so the scan screen's own element is the strip's one box: it plays the entrance on it.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: '[app-scan-strip-card]',
  imports: [CardArt, CountBadge],
  // Only the art is made anew for another printing (no old picture); the rest stays, so focus in a slot stays (SCAN-116).
  template: `
    @let c = card();
    @for (id of [c.printingId]; track id) {
      <span class="strip-art" [class.strip-art--wide]="c.landscape">
        <app-card-art [name]="c.name" state="full" [fill]="1" [imageUrl]="c.imageUrl" [landscape]="c.landscape" [variant]="c.variant" [recordTypes]="c.recordTypes" [mark]="mark()" decorative eager />
      </span>
    }
    <!-- SCAN-130: room for one more line under the code. -->
    <span class="strip-text">
      <span class="strip-name">{{ c.name }}</span>
      <span class="strip-code">{{ c.code }}@if (c.variantLabel) { {{ c.variantLabel }}}</span>
      <ng-content select=".strip-price" />
    </span>
    <app-count-badge [count]="count()" [from]="1" [topLeft]="true" [announce]="true" [bump]="bump()" (animationend)="bumped.emit()" />
    <ng-content />
  `,
  styleUrl: './scan-strip-card.scss',
})
export class ScanStripCard {
  readonly card = input.required<ScanStripPrinting>();
  readonly count = input.required<number>();
  /** The kind of the counted copies (FOIL, PROMO chip). */
  readonly mark = input<MarkKind | null>(null);
  /** Play the count tag's bump. */
  readonly bump = input(false);
  /** The bump is over. */
  readonly bumped = output();
}
