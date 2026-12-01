/**
 * View helpers for the deck stats chart (Brief H-731 §1, §2): the colour and fill pattern of each domain category,
 * the bar heights and the table rows. Pure, no Angular.
 */
import { barHeading, barLevelLabel, segmentLine, type DeckStats, type EnergyBar, type StatsSegment } from '../../core/decks/deck-stats';

export type FillPattern = 'solid' | 'diag-f' | 'diag-b' | 'dots' | 'cross' | 'hstripes' | 'bands' | 'vstripes' | 'checker' | 'bigdots';

export interface CategoryFill {
  pattern: FillPattern;
  /** CSS colours (token references), the second only for two-colour bands. */
  c1: string;
  c2: string | null;
}

/** Brief H-731 §1 and §2: a domain keeps its colour and pattern in every deck. */
const DOMAIN_FILL: Readonly<Record<string, { token: string; pattern: FillPattern }>> = {
  fury: { token: '--chart-fury', pattern: 'solid' },
  mind: { token: '--chart-mind', pattern: 'diag-f' },
  body: { token: '--chart-body', pattern: 'diag-b' },
  calm: { token: '--chart-calm', pattern: 'dots' },
  chaos: { token: '--chart-chaos', pattern: 'cross' },
  order: { token: '--chart-order', pattern: 'hstripes' },
};

const tokenOf = (domain: string) => `var(${DOMAIN_FILL[domain.toLowerCase()]?.token ?? '--chart-unmapped'})`;

/** OWN-136 (b), (c): colour plus pattern; never colour alone. */
export function categoryFill(s: Pick<StatsSegment, 'kind' | 'domains'>): CategoryFill {
  if (s.kind === 'none') return { pattern: 'vstripes', c1: 'var(--chart-none)', c2: null };
  if (s.kind === 'unknown') return { pattern: 'checker', c1: 'var(--chart-unknown)', c2: null };
  if (s.domains.length >= 2) return { pattern: 'bands', c1: tokenOf(s.domains[0]), c2: tokenOf(s.domains[1]) };
  const d = DOMAIN_FILL[(s.domains[0] ?? '').toLowerCase()];
  return d ? { pattern: d.pattern, c1: `var(${d.token})`, c2: null } : { pattern: 'bigdots', c1: 'var(--chart-unmapped)', c2: null };
}

/** OWN-131 (c): one scale; the tallest bar is the full plot height. Percent of the plot. */
export function barHeightPercent(bar: EnergyBar, bars: readonly EnergyBar[]): number {
  const max = Math.max(0, ...bars.map((b) => b.copies));
  return max > 0 ? (bar.copies / max) * 100 : 0;
}

/** The tooltip's lines (OWN-133 (b)) and the bar's accessible description (OWN-136 (d)). */
export function barLines(bar: EnergyBar): string[] {
  return bar.segments.map((s) => segmentLine(s, bar.copies));
}

export interface StatsTableRow {
  energy: string;
  total: number;
  cells: number[];
}

/** OWN-136 (d): one row per bar shown and a last "All" row (the list's totals); columns follow the distribution. */
export function statsTable(stats: DeckStats): { columns: StatsSegment[]; rows: StatsTableRow[] } {
  const columns = stats.distribution;
  const rows: StatsTableRow[] = stats.bars.map((b) => ({
    energy: barLevelLabel(b),
    total: b.copies,
    cells: columns.map((c) => b.segments.find((s) => s.label === c.label)?.copies ?? 0),
  }));
  rows.push({ energy: 'All', total: stats.counted, cells: columns.map((c) => c.copies) });
  return { columns, rows };
}

export { barHeading, barLevelLabel };
