import { afterNextRender, booleanAttribute, Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { OwnershipState } from './ownership';
import { VARIANT_CHIP_TEXT, variantChipKey } from './variant-chip';

/**
 * Card image with the ownership treatment (SPEC-005 OWN-030..036): full color, left-to-right
 * partial fill with a 1px divider, or dimmed. Only the image is darkened. Used by the deck tile and
 * the home page fan.
 *
 * Accessibility: the image's alt text is the card name by default (or `alt` when given). Set
 * `decorative` when the name is already shown or announced next to the image (e.g. the card tile's
 * heading); the image then gets `alt=""` and the missing-image placeholder is hidden from assistive
 * technology, so the name is not read twice.
 *
 * Images (SPEC-001 CARD-005, CARD-055): a plain `<img>` link to Riot's media host, lazy and async-decoded; never
 * downloaded, re-hosted or drawn to a canvas. When the URL is null or the image fails to load, the existing
 * missing-image placeholder shows instead.
 */
@Component({
  selector: 'app-card-art',
  template: `
    <div
      class="art"
      [class]="'art art--' + state()"
      [class.art--fill-in]="animateFill()"
      [class.art--fill-change]="animateChange()"
      [class.art--landscape]="isLandscape()"
      [class.art--pending]="pending()"
      [class.art--arriving]="arriving()"
      [style.--fill]="fill()"
    >
      @if (ribbon(); as r) {
        <!-- COLL-135: AA / ON / SIG / ULT / SP chip, decorative; the accessible name of the host keeps "Alt art" / "Overnumbered". -->
        <span class="ribbon" [class]="'ribbon ribbon--' + r.kind" [class.ribbon--badge]="badge()" [class.ribbon--compact]="compact()" aria-hidden="true">{{ r.text }}</span>
      }
      @if (shownUrl(); as url) {
        <img
          class="card-image"
          [src]="url"
          [alt]="altText()"
          [attr.loading]="eager() ? 'eager' : 'lazy'"
          decoding="async"
          [attr.fetchpriority]="eager() ? 'high' : null"
          (load)="onLoad($event)"
          (error)="onError(url)"
        />
        <img
          class="card-image dimmed"
          [src]="url"
          alt=""
          [attr.loading]="eager() ? 'eager' : 'lazy'"
          decoding="async"
          aria-hidden="true"
        />
      } @else {
        <div class="card-image placeholder" [attr.aria-hidden]="decorative() ? 'true' : null">
          {{ name() }}
        </div>
        <div class="card-image placeholder dimmed" aria-hidden="true">{{ name() }}</div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .art {
      position: relative;
    }
    /* Brief H-733 S8: art that was still loading at the first render fades in over --dur-fast once it has loaded
       (cached art shows at once). Opacity only, so it is allowed in virtual-scroll rows; the reserved aspect ratio
       and the raised placeholder colour behind it keep the layout still. Reduced motion: no fade (not set). The
       transform transition is the global hover zoom's (styles.scss .zoom-art), kept here because this rule wins. */
    .art--pending {
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
    }
    .art--pending .card-image {
      opacity: 0;
    }
    .art--arriving .card-image {
      transition:
        opacity var(--dur-fast) var(--ease-out),
        transform var(--dur-slow) var(--ease-out);
    }
    /* The dimmed copy covers the part that is not owned: everything right of the fill edge. */
    .dimmed {
      position: absolute;
      inset: 0;
      filter: grayscale(1) brightness(0.55);
      clip-path: inset(0 0 0 calc(var(--fill) * 100%));
    }
    .art--full .dimmed {
      display: none;
    }
    /* Landscape art (battlefields) is shown whole inside the 63:88 frame, letterboxed on the
       raised surface, never cropped (H-095 fix 2). */
    .art--landscape .card-image {
      object-fit: contain;
      background: var(--color-surface-raised);
    }
    /* COLL-135 (f) (H-1404, RJ: "right middle - right above the number count"): right edge 4 px in, bottom edge 4 px
       above the ×N badge's top (badge 1.5rem at 4 px: 32 px; 1.625rem at 40rem and below: 34 px), lifted with the badge
       (--count-badge-lift). No badge: where the badge's top would be, no gap (28 px; 30 px at 40rem and below). */
    .ribbon {
      position: absolute;
      right: var(--space-1);
      bottom: calc(var(--count-badge-lift, 0px) + 4px + 1.5rem);
      z-index: 2;
      display: inline-flex;
      align-items: center;
      height: 18px;
      padding: 0 6px;
      border-radius: var(--radius-sm);
      font-size: var(--font-size-xs);
      font-weight: 700;
      line-height: 1;
      letter-spacing: 0.02em;
      pointer-events: none;
    }
    .ribbon--badge {
      bottom: calc(var(--count-badge-lift, 0px) + 8px + 1.5rem);
    }
    @media (max-width: 40rem) {
      .ribbon {
        bottom: calc(var(--count-badge-lift, 0px) + 4px + 1.625rem);
      }
      .ribbon--badge {
        bottom: calc(var(--count-badge-lift, 0px) + 8px + 1.625rem);
      }
    }
    /* SPEC-020 0.7.0 SCAN-161 (a) (H-1641, brief H-1640 §2.3): on the scan list's small thumbnails (40 px, 32 px at
       22.5rem and narrower) the chip is centred, 2 px above the art's bottom edge (no badge on that art). */
    .ribbon.ribbon--compact {
      right: auto;
      bottom: 2px;
      left: 50%;
      padding: 0 4px;
      transform: translateX(-50%);
    }
    @media (max-width: 22.5rem) {
      .ribbon.ribbon--compact {
        height: 16px;
        padding: 0 3px;
        font-size: 10px;
      }
    }
    .ribbon--aa {
      background: var(--color-variant-aa);
      color: var(--color-variant-aa-text);
    }
    .ribbon--sig {
      background: var(--color-variant-sig);
      color: var(--color-variant-sig-text);
    }
    .ribbon--sp {
      background: var(--color-variant-sp);
      color: var(--color-variant-sp-text);
    }
    .ribbon--ult {
      background: var(--color-variant-ult);
      color: var(--color-variant-ult-text);
    }
    .ribbon--on {
      background: var(--color-variant-on);
      color: var(--color-variant-on-text);
    }
    .ribbon--foil {
      background: var(--color-variant-foil);
      color: var(--color-variant-foil-text);
    }
    .ribbon--promo {
      background: var(--color-variant-promo);
      color: var(--color-variant-promo-text);
    }
    /* COLL-135 (m) (3): the special sets' codes, the inverse of the count badge. */
    .ribbon--sgn,
    .ribbon--t1a,
    .ribbon--t1s,
    .ribbon--kda {
      background: var(--color-text);
      color: var(--color-surface-raised);
    }
    @media (forced-colors: active) {
      .ribbon {
        border: 1px solid CanvasText;
        background: Canvas;
        color: CanvasText;
      }
    }
    .art--partial::after {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: calc(var(--fill) * 100%);
      width: 1px;
      background: rgb(255 255 255 / 85%);
    }
    .placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--space-2);
      border: 1px solid var(--color-border);
      background: var(--color-art-placeholder);
      color: #fff;
      font-size: var(--font-size-sm);
      text-align: center;
    }
    /*
     * Optional one-time fill (home hero, RJ 2026-11-24): the color fills left to right from the
     * dimmed state to the owned fraction. CSS only, and the end state is the resting style, so the
     * art is correct if the animation never runs. Timing comes from --fill-delay / --fill-duration.
     */
    @media (prefers-reduced-motion: no-preference) {
      .art--fill-in .dimmed {
        animation: fill-in var(--fill-duration, 600ms) var(--ease-out) var(--fill-delay, 0ms)
          backwards;
      }
      .art--fill-in.art--full .dimmed {
        display: block;
        clip-path: inset(0 0 0 100%);
      }
      .art--fill-in.art--partial::after {
        animation: divider-in var(--fill-duration, 600ms) var(--ease-out) var(--fill-delay, 0ms)
          backwards;
      }
    }
    @keyframes fill-in {
      from {
        clip-path: inset(0 0 0 0);
      }
    }
    @keyframes divider-in {
      from {
        left: 0;
        opacity: 0;
      }
    }
    /* OWN-035 (v0.9, H-060): a fill that changes while the view is open moves over --dur-fill (180 ms); the first
       render has nothing to transition from, and reduced motion makes it instant (global rule). */
    .art--fill-change .dimmed {
      transition: clip-path var(--dur-fill, 180ms) var(--ease-out);
    }
    .art--fill-change::after {
      transition: left var(--dur-fill, 180ms) var(--ease-out);
    }
    @media (forced-colors: active) {
      .art--partial::after {
        background: CanvasText;
      }
    }
  `,
})
export class CardArt {
  readonly name = input.required<string>();
  readonly state = input.required<OwnershipState>();
  /** Owned fraction in [0, 1]. */
  readonly fill = input.required<number>();
  readonly imageUrl = input<string | null>(null);
  /** Image alt text; defaults to the card name. Ignored when `decorative` is set. */
  readonly alt = input<string>();
  /** The name is already shown or announced nearby: render the image with `alt=""`. */
  readonly decorative = input(false, { transform: booleanAttribute });
  /** Play the left-to-right fill once when first shown (decorative use on the home page). */
  readonly animateFill = input(false, { transform: booleanAttribute });

  /** Animate a fill change after the first render over `--dur-fill` (OWN-035; the deck tile's Legend art). */
  readonly animateChange = input(false, { transform: booleanAttribute });

  /**
   * The printing's `variant.kind` (COLL-135): 'alt-art' draws a blue "AA" chip, 'overnumbered' a green "ON" chip,
   * 'signature' a purple "SIG" chip (RJ 2026-12-09), every other kind (or null) none. The chip is `aria-hidden`.
   */
  readonly variant = input<string | null | undefined>(null);
  /** COLL-135 (k): the printing's `recordTypes` (Riot verbatim); the chip is chosen from these, `variant` is the fallback. */
  readonly recordTypes = input<readonly string[] | null | undefined>(null);
  /** COLL-135 (f): the host shows a ×N badge on this art, so the chip sits 4 px above it (else where its top would be). */
  readonly badge = input(false, { transform: booleanAttribute });
  /** COLL-135 (l) (H-1514): a Collection mark tile's kind (FOIL / PROMO chip, last in the precedence); null elsewhere. */
  readonly mark = input<'f' | 'p' | 'fp' | null | undefined>(null);
  /** SCAN-161 (a) (H-1641): the scan list's compact chip placement (small thumbnails, no badge on the art). */
  readonly compact = input(false, { transform: booleanAttribute });
  protected readonly ribbon = computed(() => {
    const key = variantChipKey(this.recordTypes(), this.variant(), this.mark());
    return key ? { kind: key, text: VARIANT_CHIP_TEXT[key] } : null;
  });

  /** First row of a list: load now, not lazily (it is likely the LCP image; NG0913). */
  readonly eager = input(false, { transform: booleanAttribute });

  /**
   * Known orientation from the caller (e.g. the card's category is battlefield). When set it wins
   * from the first frame, so a battlefield never flashes cropped. null = measure the loaded image.
   */
  readonly landscape = input<boolean | null>(null);

  /**
   * Orientation measured from the last loaded image, with the card it belongs to. It is kept across
   * URL changes for the same card (thumbnail → full swap) until the new image loads, and only
   * applies while the card name matches (a recycled tile showing another card starts as cover).
   */
  private readonly measured = signal<{ name: string; landscape: boolean } | null>(null);
  /** Shown whole with `contain` (H-095 fix 2). */
  protected readonly isLandscape = computed(() => {
    const known = this.landscape();
    if (known !== null) return known;
    const m = this.measured();
    return m !== null && m.name === this.name() && m.landscape;
  });

  /** The last URL that failed to load: the placeholder shows instead until the URL changes. */
  private readonly failedUrl = signal<string | null>(null);
  /** The image to show; null = the missing-image placeholder (no URL, or it failed to load). */
  protected readonly shownUrl = computed(() => {
    const url = this.imageUrl();
    return url && url !== this.failedUrl() ? url : null;
  });

  /** S8: the image had not loaded at the first render; hidden until it has. */
  protected readonly pending = signal(false);
  /** S8: the fade's transition is on (from the first pending render on, so the fade-in runs). */
  protected readonly arriving = signal(false);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => {
      const img = host.querySelector<HTMLImageElement>('img.card-image:not(.dimmed)');
      const reduce = host.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
      if (!img || img.complete || reduce) return;
      this.arriving.set(true);
      this.pending.set(true);
    });
  }

  protected onLoad(e: Event): void {
    const img = e.target as HTMLImageElement;
    this.measured.set({ name: this.name(), landscape: img.naturalWidth > img.naturalHeight });
    this.pending.set(false);
  }

  protected onError(url: string): void {
    this.failedUrl.set(url);
    this.pending.set(false);
  }

  protected readonly altText = computed(() =>
    this.decorative() ? '' : (this.alt() ?? this.name()),
  );
}
