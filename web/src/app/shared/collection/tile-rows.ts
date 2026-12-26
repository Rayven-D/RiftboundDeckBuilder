import { NgTemplateOutlet } from '@angular/common';
import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollableWindow,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  TemplateRef,
  computed,
  contentChild,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { type CollectionTile, chunkRows, gridLayout, gridMove, rowHeightFor } from './collection-view';

/** What the page's tile template gets: `let-tile` is the tile, the rest goes to `app-collection-tile` as it is. */
export interface TileRowsContext {
  readonly $implicit: CollectionTile;
  /** Position in the whole list, from 0. */
  readonly index: number;
  /** The list's one Tab stop. */
  readonly focusable: boolean;
  readonly eager: boolean;
}

/** Marks the page's tile: `<ng-template appTileRowsTile let-tile let-i="index"><app-collection-tile … /></ng-template>`. */
@Directive({ selector: 'ng-template[appTileRowsTile]' })
export class TileRowsTile {
  readonly template = inject<TemplateRef<TileRowsContext>>(TemplateRef);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the compiler reads only its type
  static ngTemplateContextGuard(_dir: TileRowsTile, ctx: unknown): ctx is TileRowsContext {
    return true;
  }
}

/**
 * A long list of card tiles in rows (COLL-066, COLL-093; H-2060): only the rows near the view are drawn, the window
 * scrolls, and the list is one Tab stop with arrow keys to every card, drawn or not. The page gives the tile itself, an
 * `app-collection-tile`, as a template, and keeps its query, dialogs and selection.
 *
 * R-06 (H-798): the host has the list's full height from the first layout. The viewport's own spacer has no height until
 * it has measured itself, and that short page clamped the scroll position a user had while the skeleton showed. So
 * nothing may be measured while this is created or first rendered (a computed style counts too): the skeleton has gone
 * and that height isn't there yet, and the read would make the browser lay out the short page. The width and the font
 * size are guesses until the `ResizeObserver` below reports.
 */
@Component({
  selector: 'app-tile-rows',
  imports: [CdkVirtualScrollViewport, CdkVirtualScrollableWindow, CdkFixedSizeVirtualScroll, CdkVirtualForOf, NgTemplateOutlet],
  host: {
    class: 'grid-host',
    '[style.--cols]': 'cols()',
    '[style.--gap.px]': 'gap()',
    '[style.min-height.px]': 'rows().length * rowHeight()',
  },
  template: `
    @if (tiles().length > 0) {
      <cdk-virtual-scroll-viewport
        scrollWindow
        role="list"
        [attr.aria-label]="label()"
        [attr.aria-describedby]="describedBy()"
        [itemSize]="rowHeight()"
        [minBufferPx]="rowHeight() * 2"
        [maxBufferPx]="rowHeight() * 4"
        (keydown)="onGridKey($event)"
        (focusin)="onGridFocus($event)"
      >
        <div
          *cdkVirtualFor="let row of rows(); let r = index; trackBy: byRow; templateCacheSize: 0"
          class="grid-row"
          [style.height.px]="rowHeight()"
          [style.top.px]="r * rowHeight()"
        >
          @for (tile of row; track tile.entryId; let c = $index) {
            <ng-container
              [ngTemplateOutlet]="tileDef().template"
              [ngTemplateOutletContext]="{
                $implicit: tile,
                index: r * cols() + c,
                focusable: r * cols() + c === activeIndex(),
                eager: r < eagerRows()
              }"
            />
          }
        </div>
      </cdk-virtual-scroll-viewport>
    }
  `,
  styles: `
    :host {
      display: block;
      min-height: 1px;
    }

    .grid-row {
      display: grid;
      grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
      column-gap: var(--gap);
      padding-bottom: var(--gap);
      box-sizing: border-box;
      align-items: start;
      /* H-696: placed by its own index, not by the viewport's content-wrapper transform (which trails the scroll by a
         frame, so fast flicks showed as layout shifts, CLS > 0). */
      position: absolute;
      inset-inline: 0;
    }

    cdk-virtual-scroll-viewport {
      display: block;
      /* Let tile focus rings and hover shadows show past the row edges. */
      overflow: visible;
      contain: none;
    }

    cdk-virtual-scroll-viewport ::ng-deep .cdk-virtual-scroll-content-wrapper {
      transform: none !important;
      contain: none;
    }
  `,
})
export class TileRows {
  readonly tiles = input.required<readonly CollectionTile[]>();
  /** The list's accessible name. */
  readonly label = input.required<string>();
  /** Id of the page's count line. */
  readonly describedBy = input.required<string>();
  /** COLL-123: `phone` is three across with an 8 px gap; else the column minimum decides, 12 px (tablet) or 16 px apart. */
  readonly size = input.required<'phone' | 'tablet' | 'desktop'>();
  protected readonly tileDef = contentChild.required(TileRowsTile);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly changes = inject(ChangeDetectorRef);

  // ---- layout
  private readonly gridWidth = signal(0);
  private readonly width = computed(() => this.gridWidth() || 1152);
  /** 9rem. */
  private readonly tileMin = signal(9 * 16);
  private readonly layout = computed(() => gridLayout(this.width(), this.tileMin(), this.size()));
  protected readonly gap = computed(() => this.layout().gap);
  protected readonly cols = computed(() => this.layout().cols);
  protected readonly rowHeight = computed(() => rowHeightFor(this.width(), this.cols(), this.gap()));
  protected readonly rows = computed(() => chunkRows(this.tiles(), this.cols()));
  /** A row keeps its element when the list changes, so a tile that stays in it does too, with its focus (PRICE-145). */
  protected readonly byRow = (r: number): number => r;
  /**
   * Rows in the first screen load their images eagerly: any of them can be the LCP image (NG0913,
   * H-095 fix 9). Rows further down stay lazy (COLL-067).
   */
  protected readonly eagerRows = computed(() =>
    Math.ceil((globalThis.innerHeight || 1000) / Math.max(1, this.rowHeight())),
  );

  // ---- roving focus (brief §7)
  /** The index of the one Tab stop. */
  readonly activeIndex = signal(0);

  constructor() {
    // Keep the roving tab stop on a tile that exists.
    effect(() => {
      const n = this.tiles().length;
      if (untracked(this.activeIndex) >= n) this.activeIndex.set(0);
    });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        this.gridWidth.set(entries[0].contentRect.width);
        this.tileMin.set(9 * (Number.parseFloat(getComputedStyle(this.host.ownerDocument.documentElement).fontSize) || 16));
      });
      ro.observe(this.host);
      inject(DestroyRef).onDestroy(() => ro.disconnect());
    }
  }

  /** The tile's button of the list item `el` is in: also from its price chip, a sibling of the button (PRICE-131). */
  private tileButton(el: EventTarget | null): HTMLElement | null {
    return (el as HTMLElement).closest('app-collection-tile')?.querySelector<HTMLElement>('[data-entry]') ?? null;
  }

  private indexOf(entryId: string | undefined): number {
    return this.tiles().findIndex((t) => t.entryId === entryId);
  }

  protected onGridKey(e: KeyboardEvent): void {
    const target = this.tileButton(e.target);
    if (!target) return;
    const at = this.indexOf(target.dataset['entry']);
    const index = at < 0 ? this.activeIndex() : at;
    const next = gridMove(e.key, e.ctrlKey || e.metaKey, index, this.tiles().length, this.cols());
    if (next === null) return;
    e.preventDefault();
    this.focusTile(this.tiles()[next].entryId);
  }

  protected onGridFocus(e: FocusEvent): void {
    const i = this.indexOf(this.tileButton(e.target)?.dataset['entry']);
    if (i >= 0) this.activeIndex.set(i);
  }

  /**
   * COLL-093 (d): a search or sort change shows the result from the top of the list. Only scrolls back when the
   * list's top has gone under the sticky header and toolbar; the page above the list is left as it is.
   */
  toTop(): void {
    const { header, toolbar } = this.bars();
    const top = Math.max(0, this.host.getBoundingClientRect().top + scrollY - header - toolbar);
    if (scrollY > top) scrollTo({ top });
  }

  /** Scrolls the tile's row into view (it may not be rendered yet) and focuses its button. */
  focusTile(entryId: string): void {
    const index = this.indexOf(entryId);
    if (index < 0) return;
    this.activeIndex.set(index);
    const h = this.rowHeight();
    const top = this.host.getBoundingClientRect().top + scrollY + Math.floor(index / this.cols()) * h;
    const { header, toolbar } = this.bars();
    const visibleTop = scrollY + header + toolbar;
    // H-245 Accept 6 (COLL-094 e): keep the row clear of the floating button (and the phone tab bar). A scripted
    // scroll ignores scroll-padding, so read the page's bottom padding (the FAB clearance; 0 without a button).
    const bottomPad = parseFloat(getComputedStyle(this.host.ownerDocument.documentElement).scrollPaddingBottom) || 0;
    const visibleBottom = scrollY + innerHeight - bottomPad;
    if (top < visibleTop) scrollTo({ top: top - header - toolbar });
    else if (top + h > visibleBottom) scrollTo({ top: top + h - innerHeight + bottomPad });
    // The Tab stop moves in the same step as the focus: a Tab pressed before the next render would skip the tile's price link.
    this.changes.detectChanges();
    let tries = 0;
    const attempt = () => {
      const el = this.host.querySelector<HTMLElement>(`[data-entry="${CSS.escape(entryId)}"]`);
      if (el) el.focus({ preventScroll: true });
      else if (tries++ < 10) requestAnimationFrame(attempt);
    };
    attempt();
  }

  /** The heights of the sticky header and search bar over the list. */
  private bars(): { header: number; toolbar: number } {
    const height = (selector: string) => this.host.ownerDocument.querySelector(selector)?.getBoundingClientRect().height;
    return { header: height('.site-header') ?? 64, toolbar: height('.toolbar') ?? 56 };
  }
}
