/**
 * Deck stats (SPEC-005 v0.26 section O, OWN-129…139; SPEC-006 DECK-145). One pure computation shared by Deck detail
 * and the deck editor (OWN-138): it reads the Legend, the Chosen Champion and the Main Deck of a deck or a draft and
 * the card catalog, and nothing else (no ownership, locks, bans or legality). Nothing is stored (OWN-138 (d)).
 *
 * Data status (OWN-139, `unverified` until H-020): energy reads `stats.energy`, might `stats.might`, domains `domains`.
 * The live payload may hold none of them yet; the view then shows the OWN-137 messages, with no code change.
 */
import { domainDisplayName } from '../cards/display-names';
import type { CardKey, DeckCard, PlayableCard } from './types';

export type DomainSegmentKind = 'deck-domain' | 'dual' | 'none' | 'outside' | 'unknown';

/** One domain category with its copies (OWN-132, OWN-135). */
export interface StatsSegment {
  kind: DomainSegmentKind;
  /** The category's domain set: the Legend's order for deck domains and the dual set, alphabetical otherwise. */
  domains: string[];
  label: string;
  copies: number;
  /** OWN-132 (c) (4): "Outside this deck's domains"; never true without a known Legend (OWN-132 (e)). */
  outsideDeck: boolean;
}

export interface EnergyBar {
  /** 0…8; 8 with `plus` is "8+". */
  level: number;
  plus: boolean;
  copies: number;
  segments: StatsSegment[];
}

export interface DeckStats {
  /** N: counted copies (OWN-130). */
  counted: number;
  notInCatalog: number;
  noEnergy: number;
  /** The Legend's domains; null = no known Legend (OWN-132 (e)). */
  deckDomains: string[] | null;
  /** 1…8+, plus the 0 bar first only when it has copies (OWN-131). */
  bars: EnergyBar[];
  /** One decimal, half up; null = no might in the data or N = 0 (OWN-134 (d)). */
  averageMight: number | null;
  /** Every counted copy by category (OWN-135). */
  distribution: StatsSegment[];
}

/** The zones the stats read (OWN-138 (a)): a stored deck or an editor draft both fit. */
export interface DeckStatsZones {
  legend: DeckCard | null;
  champion: DeckCard | null;
  main: readonly DeckCard[];
}

export type StatsCatalog = Readonly<Record<CardKey, PlayableCard>>;

/** OWN-131 (d): a usable energy is a whole number of 0 or more. */
function energyOf(card: PlayableCard): number | null {
  const e = card.stats.energy;
  return typeof e === 'number' && Number.isInteger(e) && e >= 0 ? e : null;
}

const byName = (a: string, b: string) => a.localeCompare(b, 'en');

interface Category {
  key: string;
  /** Sort rank: OWN-132 (c) groups 1…5, then the index or label inside the group. */
  rank: number;
  sub: number | string;
  segment: Omit<StatsSegment, 'copies'>;
}

function categorize(card: PlayableCard, deck: string[] | null): Category {
  const d = card.domains;
  if (d === null) return { key: '?unknown', rank: 5, sub: 0, segment: { kind: 'unknown', domains: [], label: 'Unknown domain', outsideDeck: false } };
  const set = [...new Set(d)];
  if (set.length === 0) return { key: '?none', rank: 3, sub: 0, segment: { kind: 'none', domains: [], label: 'No domain', outsideDeck: false } };
  if (deck !== null) {
    if (set.length === 1 && deck.includes(set[0])) {
      return { key: set[0], rank: 1, sub: deck.indexOf(set[0]), segment: { kind: 'deck-domain', domains: set, label: domainDisplayName(set[0]), outsideDeck: false } };
    }
    if (set.length > 1 && set.every((x) => deck.includes(x))) {
      // OWN-132 (c) (2): the dual category, counted whole, labelled in the Legend's order.
      const ordered = deck.filter((x) => set.includes(x));
      const label = ordered.map(domainDisplayName).join(' + ');
      return { key: label, rank: 2, sub: label, segment: { kind: 'dual', domains: ordered, label, outsideDeck: false } };
    }
  }
  // OWN-132 (c) (4) and (e): any other known set, names alphabetical, its own segment in alphabetical order.
  const sorted = [...set].sort(byName);
  const label = sorted.map(domainDisplayName).join(' + ');
  return { key: label, rank: 4, sub: label, segment: { kind: 'outside', domains: sorted, label, outsideDeck: deck !== null } };
}

function compareCategory(a: Category, b: Category): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  if (typeof a.sub === 'number' && typeof b.sub === 'number') return a.sub - b.sub;
  return byName(String(a.sub), String(b.sub));
}

class Tally {
  private readonly counts = new Map<string, { cat: Category; copies: number }>();
  total = 0;
  add(cat: Category, qty: number): void {
    const t = this.counts.get(cat.key);
    if (t) t.copies += qty;
    else this.counts.set(cat.key, { cat, copies: qty });
    this.total += qty;
  }
  segments(): StatsSegment[] {
    return [...this.counts.values()]
      .filter((t) => t.copies > 0)
      .sort((a, b) => compareCategory(a.cat, b.cat))
      .map((t) => ({ ...t.cat.segment, domains: [...t.cat.segment.domains], copies: t.copies }));
  }
}

/** OWN-134 (b): one decimal, rounded half up (2.15… → 2.2, 1.25 → 1.3). */
export function roundHalfUp1(value: number): number {
  return Math.floor(value * 10 + 0.5 + 1e-9) / 10;
}

/** OWN-138 (a): the deck stats of a deck or a draft. */
export function computeDeckStats(zones: DeckStatsZones, catalog: StatsCatalog): DeckStats {
  const legend = zones.legend ? catalog[zones.legend.cardKey] : undefined;
  const deckDomains = legend && legend.domains !== null ? [...new Set(legend.domains)] : null;

  const entries = [...(zones.champion ? [zones.champion] : []), ...zones.main];
  const bars = new Map<number, Tally>();
  for (let l = 0; l <= 8; l++) bars.set(l, new Tally());
  const all = new Tally();
  let counted = 0;
  let notInCatalog = 0;
  let noEnergy = 0;
  let mightSum = 0;
  let anyMight = false;

  for (const e of entries) {
    if (!(e.qty > 0)) continue;
    const card = catalog[e.cardKey];
    if (!card) {
      notInCatalog += e.qty; // OWN-130 / OWN-137 (c)
      continue;
    }
    counted += e.qty;
    const cat = categorize(card, deckDomains);
    all.add(cat, e.qty);
    const might = card.stats.might;
    if (typeof might === 'number' && Number.isFinite(might)) {
      anyMight = true;
      mightSum += might * e.qty;
    }
    const energy = energyOf(card);
    if (energy === null) noEnergy += e.qty;
    else bars.get(Math.min(energy, 8))!.add(cat, e.qty);
  }

  const out: EnergyBar[] = [];
  for (let l = 0; l <= 8; l++) {
    const t = bars.get(l)!;
    if (l === 0 && t.total === 0) continue; // OWN-131 (b): the 0 bar only when present
    out.push({ level: l, plus: l === 8, copies: t.total, segments: t.segments() });
  }

  return {
    counted,
    notInCatalog,
    noEnergy,
    deckDomains,
    bars: out,
    averageMight: counted > 0 && anyMight ? roundHalfUp1(mightSum / counted) : null,
    distribution: all.segments(),
  };
}

// ---- text (OWN-133, OWN-135, OWN-137; strings are the spec's, *default, proposed*) ----

export const cardsText = (n: number) => `${n} ${n === 1 ? 'card' : 'cards'}`;

/** Whole percent, nearest (OWN-133 (b)); the column may not add to 100. */
export const percent = (c: number, t: number) => (t > 0 ? Math.round((c / t) * 100) : 0);

export const barLevelLabel = (b: EnergyBar) => (b.plus ? '8+' : String(b.level));

/** "Energy 2: 4 cards" (OWN-133 (b), OWN-136 (d)). */
export const barHeading = (b: EnergyBar) => `Energy ${barLevelLabel(b)}: ${cardsText(b.copies)}`;

/** OWN-133 (b): a category outside the deck's domains (H-1422, Copy Review E16). */
export const OUTSIDE_NOTE = 'Off-domain';

/** "Fury: 1 of 4 (25%)", outside ones with ", off-domain" as plain text (OWN-133 (b); OWN-170 B6).
 *  `withNote: false` leaves the note out, for a visible row that shows it on its own second line (B5). */
export function segmentLine(s: StatsSegment, total: number, withNote = true): string {
  const note = withNote && s.outsideDeck ? `, ${OUTSIDE_NOTE.charAt(0).toLowerCase()}${OUTSIDE_NOTE.slice(1)}` : '';
  return `${s.label}: ${s.copies} of ${total} (${percent(s.copies, total)}%)${note}`;
}

/** "Deck domains: Fury and Calm" / the OWN-132 (e) line. */
export function deckDomainsLine(d: string[] | null): string {
  if (d === null) return 'Deck domains unknown: this deck has no known Legend.';
  if (d.length === 0) return 'Deck domains: none';
  const n = d.map(domainDisplayName); // CARD-058 (a)
  const list = n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
  return `Deck domains: ${list}`;
}

/**
 * OWN-130…138 texts. H-1422 (RJ 2026-12-13, Copy Review E15): one line when the card data has nothing to chart
 * (`noCatalog`, also when the data is loaded but has no might, energy or domains for these cards), and short notes.
 */
export const STATS_TEXT = {
  empty: 'No Main Deck cards yet.',
  noCatalog: "Stats need card data that isn't loaded yet.",
  noEnergyAll: "Energy isn't in the card data yet.",
  noMight: 'Not in the card data yet.',
  noDomains: "Domains aren't in the card data yet.",
  mightNote: (n: number) => `Over ${cardsText(n)}.`,
  notInCatalog: (n: number) => `${cardsText(n)} not counted.`,
  noEnergy: (n: number) => (n === 1 ? '1 card has no energy.' : `${n} cards have no energy.`),
} as const;

/**
 * H-1422 (E15): the counted cards have no might, no energy and no domain in the card data, so no chart can show
 * anything; the section shows `STATS_TEXT.noCatalog` alone.
 */
export function statsHaveNoData(s: DeckStats): boolean {
  return s.counted > 0 && s.averageMight === null && s.noEnergy === s.counted && s.distribution.every((d) => d.kind === 'unknown');
}

/** H-1422 (DECK-C13): the compact Deck stats card shows only when it has something to draw. */
export function statsShowable(s: DeckStats | null): boolean {
  return s !== null && s.counted > 0 && !statsHaveNoData(s);
}

/** The editor's closed-disclosure summary (Brief H-731 §3.1, §5.2; OWN-129 (b) v0.42): "52 cards" with the chip
 *  "Average might 2.2" (`chip` null when there is no might). */
export function statsSummary(s: DeckStats | null): { text: string; chip: string | null } {
  if (s === null) return { text: STATS_TEXT.noCatalog, chip: null };
  if (s.counted === 0) return { text: STATS_TEXT.empty, chip: null };
  if (statsHaveNoData(s)) return { text: STATS_TEXT.noCatalog, chip: null };
  return { text: cardsText(s.counted), chip: s.averageMight === null ? null : `Average might ${s.averageMight.toFixed(1)}` };
}
