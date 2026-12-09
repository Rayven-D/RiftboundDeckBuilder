// CARD-033 / CARD-034 / CARD-039 (name lookup) and CARD-036 (set + collector-number lookup) over one snapshot.
import { collectorKey } from './collector.ts';
import { compareCodePoint } from './compare.ts';
import { nameKey } from './name-key.ts';
import { makePrintingComparator } from './printing-sort.ts';
import type { CardLookup, CardSnapshot, PlayableCard, Printing } from './types.ts';

export interface PrintingRef {
  setCode: string;
  collectorNumber: string;
}

/**
 * Parses a public code `SET-NUMBER[suffix]` (e.g. `OGN-007a`, `RAD-SP1/005`) or a TTS token
 * `SET-NUMBER-ART` (e.g. `OGN-265-1`). The trailing TTS number is an art number, not a copy count
 * (CARD-036 0.4.1); this parser drops it, and the importer applies its suffix hint (IMP-036a) before the lookup,
 * so the lookup itself never needs it. Returns null if there is no `-`.
 */
export function parsePublicCode(code: string): PrintingRef | null {
  const s = code.normalize('NFKC').trim();
  const dash = s.indexOf('-');
  if (dash <= 0 || dash === s.length - 1) return null;
  const setCode = s.slice(0, dash);
  let rest = s.slice(dash + 1);
  const tts = /^(.+)-([0-9]+)$/u.exec(rest);
  if (tts) rest = tts[1] as string;
  return { setCode, collectorNumber: rest };
}

/** CARD-034: `nameKey` output with one leading `a ` / `the ` token removed; unchanged if nothing would remain. */
function dropArticle(key: string): string {
  const m = /^(?:a|the) (.+)$/u.exec(key);
  return m ? (m[1] as string) : key;
}

/**
 * CARD-039: `"<champion name>, <Legend name>"` for each Legend with a `championTag`, where the champion name is the
 * `riotName` shared by every champion unit with that tag (a Legend whose units don't share one name gets no alias).
 * Riot data only; never a `cardKey`.
 */
export function legendAliases(cards: readonly PlayableCard[]): { alias: string; cardKey: string }[] {
  const unitNames = new Map<string, Set<string>>();
  for (const c of cards) {
    if (c.isChampionUnit !== true || c.championTag === null) continue;
    const names = unitNames.get(c.championTag) ?? new Set<string>();
    names.add(c.riotName);
    unitNames.set(c.championTag, names);
  }
  const out: { alias: string; cardKey: string }[] = [];
  for (const c of cards) {
    if (c.category !== 'legend' || c.championTag === null) continue;
    const names = unitNames.get(c.championTag);
    if (names?.size !== 1) continue;
    out.push({ alias: `${[...names][0] as string}, ${c.riotName}`, cardKey: c.cardKey });
  }
  return out;
}

export type NameLookup =
  | { status: 'found'; card: PlayableCard; method: 'exact' | 'article' | 'legend' }
  | { status: 'ambiguous'; cardKeys: string[] }
  | { status: 'not-found' };

export class CardIndex {
  readonly snapshot: CardSnapshot;
  private readonly cardsByKey = new Map<string, PlayableCard>();
  private readonly cardsByLoose = new Map<string, PlayableCard[]>();
  private readonly legendsByKey = new Map<string, Set<string>>();
  private readonly legendsByLoose = new Map<string, Set<string>>();
  private readonly printingsById = new Map<string, Printing>();
  private readonly printingsByCollector = new Map<string, Printing[]>();
  private readonly compare: (a: Printing, b: Printing) => number;

  constructor(snapshot: CardSnapshot) {
    this.snapshot = snapshot;
    this.compare = makePrintingComparator(new Map(snapshot.sets.map((s) => [s.code, s.setOrder])));
    for (const c of snapshot.cards) {
      this.cardsByKey.set(c.cardKey, c);
      const loose = dropArticle(c.cardKey);
      const list = this.cardsByLoose.get(loose);
      if (list) list.push(c);
      else this.cardsByLoose.set(loose, [c]);
    }
    const add = (map: Map<string, Set<string>>, key: string, cardKey: string): void => {
      const set = map.get(key) ?? new Set<string>();
      set.add(cardKey);
      map.set(key, set);
    };
    for (const { alias, cardKey } of legendAliases(snapshot.cards)) {
      add(this.legendsByKey, nameKey(alias), cardKey);
      add(this.legendsByLoose, dropArticle(nameKey(alias)), cardKey);
    }
    for (const p of snapshot.printings) {
      this.printingsById.set(p.printingId, p);
      const k = `${p.setCode}\u0000${p.collector.key}`;
      const list = this.printingsByCollector.get(k);
      if (list) list.push(p);
      else this.printingsByCollector.set(k, [p]);
    }
  }

  /**
   * Name lookup (CARD-033, CARD-034, CARD-039): exact `nameKey` first (the article, if any, always matches); otherwise
   * `looseKey` on both sides: one card is found (`article`), several are ambiguous; none → a Legend by
   * `"<champion>, <Legend name>"` (`legend`), exact key first, then loose; else not-found. No fuzzy matching.
   */
  lookupName(nameOrKey: string): NameLookup {
    const key = nameKey(nameOrKey);
    const exact = this.cardsByKey.get(key);
    if (exact) return { status: 'found', card: exact, method: 'exact' };
    if (!key) return { status: 'not-found' };
    const matches = this.cardsByLoose.get(dropArticle(key)) ?? [];
    if (matches.length === 1) return { status: 'found', card: matches[0] as PlayableCard, method: 'article' };
    if (matches.length > 1) return { status: 'ambiguous', cardKeys: matches.map((c) => c.cardKey).sort(compareCodePoint) };
    const legends = this.legendsByKey.get(key) ?? this.legendsByLoose.get(dropArticle(key));
    if (legends?.size === 1) {
      const card = this.cardsByKey.get([...legends][0] as string);
      if (card) return { status: 'found', card, method: 'legend' };
    }
    if (legends && legends.size > 1) return { status: 'ambiguous', cardKeys: [...legends].sort(compareCodePoint) };
    return { status: 'not-found' };
  }

  /** The card for a name or cardKey, or undefined when not found or ambiguous (`lookupName` tells them apart). */
  findCard(nameOrKey: string): PlayableCard | undefined {
    const r = this.lookupName(nameOrKey);
    return r.status === 'found' ? r.card : undefined;
  }

  printing(printingId: string): Printing | undefined {
    return this.printingsById.get(printingId);
  }

  printingsOf(card: PlayableCard): Printing[] {
    return card.printingIds.map((id) => this.printingsById.get(id)).filter((p): p is Printing => p !== undefined);
  }

  /** Printings in printingSortKey order (CARD-070). */
  sortedPrintings(): Printing[] {
    return [...this.snapshot.printings].sort(this.compare);
  }

  /** CARD-036 */
  lookupPrinting(setCode: string, collectorNumber: string): CardLookup {
    const set = setCode.normalize('NFKC').trim().toUpperCase();
    const wanted = collectorKey(collectorNumber);
    const matches = this.printingsByCollector.get(`${set}\u0000${wanted.key}`) ?? [];
    if (matches.length === 0) return { status: 'not-found' };
    const cardKeys = [...new Set(matches.map((p) => p.cardKey))].sort(compareCodePoint);
    if (cardKeys.length > 1) return { status: 'ambiguous', cardKeys };

    const rank = (p: Printing): number => {
      if (wanted.suffix !== null) return p.collector.suffix === wanted.suffix ? 0 : 1;
      return p.collector.suffix === null || p.variant.kind === 'base' ? 0 : 1;
    };
    const ordered = [...matches].sort((a, b) => rank(a) - rank(b) || this.compare(a, b));
    const result: CardLookup = {
      status: 'found',
      cardKey: cardKeys[0] as string,
      printingIds: ordered.map((p) => p.printingId),
    };
    if (wanted.suffix !== null && !matches.some((p) => p.collector.suffix === wanted.suffix)) {
      result.note = 'variant-not-found';
    }
    return result;
  }

  /** CARD-036 for a public code or TTS token. */
  lookupPublicCode(code: string): CardLookup {
    const ref = parsePublicCode(code);
    return ref ? this.lookupPrinting(ref.setCode, ref.collectorNumber) : { status: 'not-found' };
  }
}
