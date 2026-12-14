import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  OnDestroy,
  signal,
} from '@angular/core';
import {
  cardsText,
  deckDomainsLine,
  OUTSIDE_NOTE,
  percent,
  segmentLine,
  statsSummary,
  STATS_TEXT,
  statsHaveNoData,
  type DeckStats,
  type StatsSegment,
} from '../../core/decks/deck-stats';
import { Icon } from '../icon';
import { MetaChip } from '../meta-chip';
import { barHeading, barHeightPercent, barLevelLabel, barLines, categoryFill, statsTable, type CategoryFill } from './deck-stats-view';

type Group = 'energy' | 'dist';
type Via = 'hover' | 'tap' | 'focus';

interface Tip {
  group: Group;
  /** The bar's level label ("0" … "8+") or the category label: the tooltip stays on it while the draft changes. */
  key: string;
  via: Via;
}

interface TipContent {
  heading: string;
  lines: { text: string; seg: StatsSegment }[];
}

let nextId = 0;

/**
 * SPEC-005 OWN-129…138 / SPEC-006 DECK-145: the Deck stats section, one component for Deck detail (always open, no
 * disclosure, RJ 2026-11-30 H-725) and the deck editor (a disclosure, closed by default; Brief H-731 §5.2). It draws
 * the `DeckStats` it is given (null = the card data isn't loaded) and stores nothing (OWN-138 (d)).
 *
 * Fills are CSS gradients (Brief H-731 §2's patterns), so the bars, legend, list, tooltip and table swatches share
 * one class per pattern; the pattern ink and the 1 px segment divider are `--chart-ink`, the surface underneath.
 */
@Component({
  selector: 'app-deck-stats',
  imports: [Icon, MetaChip],
  templateUrl: './deck-stats.html',
  styleUrl: './deck-stats.scss',
  host: {
    '(document:pointerdown)': 'onDocPointerDown($event)',
    '(document:keydown.escape)': 'onEscape()',
    '(window:resize)': 'close()',
  },
})
export class DeckStatsSection implements OnDestroy {
  /** The figures; null = "Stats need the card data, which isn't loaded." (OWN-137 (b)). */
  readonly stats = input.required<DeckStats | null>();
  /** The editor's closed-by-default disclosure (Brief H-731 §3.1, §5.2); Deck detail is always open (OWN-129). */
  readonly disclosure = input(false);
  /** Inside the Deck stats dialog (RJ 2026-12-01): no heading or card frame, the dialog supplies both. */
  readonly embedded = input(false);

  protected readonly text = STATS_TEXT;
  protected readonly outsideNote = OUTSIDE_NOTE;
  protected readonly cardsText = cardsText;
  protected readonly barHeading = barHeading;
  protected readonly barLevelLabel = barLevelLabel;
  protected readonly uid = `deck-stats-${++nextId}`;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** Disclosure state: not stored, lasts until the page unmounts (Brief H-731 §3.1). */
  protected readonly expanded = signal(false);
  protected readonly isOpen = computed(() => !this.disclosure() || this.expanded());
  protected readonly tableOpen = signal(false);
  protected readonly summary = computed(() => statsSummary(this.stats()));

  /** H-1422 (E15): counted cards, but none with might, energy or domain data. */
  protected readonly noData = computed(() => {
    const s = this.stats();
    return s !== null && statsHaveNoData(s);
  });
  protected readonly ready = computed(() => {
    const s = this.stats();
    return s !== null && s.counted > 0 && !this.noData() ? s : null;
  });
  protected readonly domainsLine = computed(() => deckDomainsLine(this.ready()?.deckDomains ?? null));
  protected readonly allNoEnergy = computed(() => {
    const s = this.ready();
    return s !== null && s.noEnergy === s.counted;
  });
  protected readonly allUnknown = computed(() => {
    const s = this.ready();
    return s !== null && s.distribution.length === 1 && s.distribution[0].kind === 'unknown';
  });
  /** The legend under the energy chart: the categories present in the bars, OWN-132 order. */
  protected readonly legend = computed(() => {
    const s = this.ready();
    if (!s) return [];
    const inBars = new Set(s.bars.flatMap((b) => b.segments.map((x) => x.label)));
    return s.distribution.filter((d) => inBars.has(d.label));
  });
  protected readonly table = computed(() => {
    const s = this.ready();
    return s ? statsTable(s) : null;
  });
  protected readonly averageLabel = computed(() => {
    const s = this.ready();
    if (!s) return '';
    return s.averageMight === null ? `Average might: ${STATS_TEXT.noMight}` : `Average might ${s.averageMight.toFixed(1)}, over ${cardsText(s.counted)}`;
  });

  // ---- roving tab stops (OWN-133 (e)) and the tooltip

  protected readonly energyIndex = signal(0);
  protected readonly distIndex = signal(0);
  protected readonly tip = signal<Tip | null>(null);
  protected readonly tipPos = signal<{ left: number; top: number; arrow: number; below: boolean } | null>(null);
  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private pointerType: string | null = null;
  private pointerAt = 0;

  protected readonly tipContent = computed((): TipContent | null => {
    const t = this.tip();
    const s = this.ready();
    if (!t || !s) return null;
    if (t.group === 'energy') {
      const bar = s.bars.find((b) => barLevelLabel(b) === t.key);
      if (!bar) return null;
      return { heading: barHeading(bar), lines: bar.segments.map((seg) => ({ text: segmentLine(seg, bar.copies, false), seg })) };
    }
    const seg = s.distribution.find((d) => d.label === t.key);
    return seg ? { heading: '', lines: [{ text: segmentLine(seg, s.counted, false), seg }] } : null;
  });

  protected fill(seg: Pick<StatsSegment, 'kind' | 'domains'>): CategoryFill {
    return categoryFill(seg);
  }

  protected barHeight(i: number): string {
    const s = this.ready()!;
    const bar = s.bars[i];
    return bar.copies === 0 ? '0px' : `max(4px, ${barHeightPercent(bar, s.bars).toFixed(3)}%)`;
  }

  protected barDescription(i: number): string {
    return barLines(this.ready()!.bars[i]).join('. ');
  }

  protected distLabel(seg: StatsSegment): string {
    return segmentLine(seg, this.ready()!.counted);
  }

  protected pct(c: number): number {
    return percent(c, this.ready()?.counted ?? 0);
  }

  protected toggle(): void {
    this.expanded.update((v) => !v);
    if (!this.expanded()) this.close();
  }

  protected toggleTable(): void {
    this.tableOpen.update((v) => !v);
  }

  protected isTip(group: Group, key: string): boolean {
    const t = this.tip();
    return t !== null && t.group === group && t.key === key;
  }

  private keyOf(group: Group, i: number): string | null {
    const s = this.ready();
    if (!s) return null;
    if (group === 'energy') return s.bars[i] ? barLevelLabel(s.bars[i]) : null;
    return s.distribution[i]?.label ?? null;
  }

  private open(group: Group, i: number, via: Via): void {
    const key = this.keyOf(group, i);
    if (key === null) return;
    this.cancelClose();
    const same = this.isTip(group, key);
    this.tip.set({ group, key, via });
    if (!same) this.tipPos.set(null);
    afterNextRender({ read: () => this.place() }, { injector: this.injector });
  }

  protected close(): void {
    this.cancelClose();
    this.tip.set(null);
    this.tipPos.set(null);
  }

  private cancelClose(): void {
    if (this.closeTimer !== null) clearTimeout(this.closeTimer);
    this.closeTimer = null;
  }

  private scheduleClose(): void {
    this.cancelClose();
    // Time to cross the 8 px gap onto the tooltip (WCAG 1.4.13 hoverable).
    this.closeTimer = setTimeout(() => this.close(), 150);
  }

  /** OWN-133 (f): centred on the column, above it with an 8 px gap, kept 8 px inside the viewport; flips below. */
  private place(): void {
    const t = this.tip();
    if (!t) return;
    const root = this.host.nativeElement;
    const tipEl = root.querySelector<HTMLElement>('.tip');
    const anchor = root.querySelector<HTMLElement>(`[data-group="${t.group}"][data-key="${CSS.escape(t.key)}"]`);
    const wrap = root.querySelector<HTMLElement>('.body');
    if (!tipEl || !anchor || !wrap) return;
    const a = anchor.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
    const tw = tipEl.offsetWidth;
    const th = tipEl.offsetHeight;
    const vw = document.documentElement.clientWidth || innerWidth;
    const centre = a.left + a.width / 2;
    const left = Math.max(8, Math.min(centre - tw / 2, vw - 8 - tw));
    const top = t.group === 'dist' ? a.top + 10 : a.top; // the stacked bar's hit area extends 10 px above it
    const bottom = t.group === 'dist' ? a.bottom - 10 : a.bottom;
    // H-759: above the stacked bar the tip must not cover the "Domain distribution" heading (it would on phones).
    const heading = t.group === 'dist' ? root.querySelector<HTMLElement>('.dist .label') : null;
    const floor = Math.max(8, heading ? heading.getBoundingClientRect().bottom : 0);
    const below = top - 8 - th < floor;
    const y = below ? bottom + 8 : top - 8 - th;
    this.tipPos.set({ left: left - w.left, top: y - w.top, arrow: Math.max(12, Math.min(centre - left, tw - 12)), below });
  }

  // ---- events

  protected onPointerDown(e: PointerEvent): void {
    this.pointerType = e.pointerType;
    this.pointerAt = performance.now();
  }

  private pointerRecent(): boolean {
    return performance.now() - this.pointerAt < 800;
  }

  protected onPointerEnter(group: Group, i: number, e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return; // OWN-133 (c): hover is a fine pointer; touch uses tap
    this.open(group, i, 'hover');
  }

  protected onPointerLeave(e: PointerEvent): void {
    if (e.pointerType !== 'mouse') return;
    if (this.tip()?.via === 'hover') this.scheduleClose();
  }

  protected onTipEnter(): void {
    this.cancelClose();
  }

  protected onTipLeave(): void {
    if (this.tip()?.via === 'hover') this.scheduleClose();
  }

  protected onClick(group: Group, i: number): void {
    this.setRoving(group, i);
    const key = this.keyOf(group, i);
    if (key === null) return;
    const touch = this.pointerRecent() && (this.pointerType === 'touch' || this.pointerType === 'pen');
    if (touch) {
      // OWN-133 (d): tap opens, tapping the same bar closes, another bar moves it.
      if (this.isTip(group, key)) this.close();
      else this.open(group, i, 'tap');
      return;
    }
    if (!this.isTip(group, key)) this.open(group, i, this.pointerRecent() ? 'hover' : 'focus');
  }

  protected onFocus(group: Group, i: number): void {
    this.setRoving(group, i);
    if (this.pointerRecent()) return; // a tap or click focuses too: the click decides
    this.open(group, i, 'focus'); // OWN-133 (e): focus opens that bar's tooltip
  }

  protected onFocusOut(e: FocusEvent): void {
    const next = e.relatedTarget as Node | null;
    const group = (e.currentTarget as HTMLElement | null) ?? null;
    if (next && group?.contains(next)) return;
    if (this.tip()?.via === 'focus') this.close();
  }

  protected onKey(group: Group, i: number, e: KeyboardEvent): void {
    const n = group === 'energy' ? (this.ready()?.bars.length ?? 0) : (this.ready()?.distribution.length ?? 0);
    let to: number | null = null;
    if (e.key === 'ArrowRight') to = Math.min(n - 1, i + 1);
    else if (e.key === 'ArrowLeft') to = Math.max(0, i - 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = n - 1;
    if (to === null) return;
    e.preventDefault();
    this.pointerAt = 0;
    this.setRoving(group, to);
    const btn = this.host.nativeElement.querySelectorAll<HTMLElement>(`[data-group="${group}"]`)[to];
    if (btn && btn !== document.activeElement) btn.focus();
    else this.open(group, to, 'focus');
  }

  private setRoving(group: Group, i: number): void {
    (group === 'energy' ? this.energyIndex : this.distIndex).set(i);
  }

  protected onDocPointerDown(e: PointerEvent): void {
    const t = this.tip();
    if (!t) return;
    const target = e.target as Node | null;
    const chart = this.host.nativeElement.querySelectorAll('.chart, .stack, .tip');
    if (target && [...chart].some((el) => el.contains(target))) return;
    this.close(); // OWN-133 (d): tapping anywhere outside the chart closes it
  }

  protected onEscape(): void {
    if (this.tip()) this.close(); // OWN-133 (c)-(e); focus stays, the next move reopens
  }

  ngOnDestroy(): void {
    this.cancelClose();
  }
}
