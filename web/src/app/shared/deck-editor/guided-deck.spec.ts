/**
 * SPEC-006 P2 (H-1829), the guide's pure rules on the shipped card, ban and format data: DECK-152, DECK-154, DECK-156,
 * DECK-157 to DECK-159, DECK-161 to DECK-163 (ACs 72 to 80). The counts are read from the format data here too.
 */
import banlistJson from '../../../../../data/banlist.json';
import formatsJson from '../../../../../data/formats.json';
import { displayName } from '../../core/cards/display-names';
import { ZONE_ORDER, zoneEntries, type DeckZone, type UserDeck } from '../../core/decks';
import { evaluateLegality, legalityCatalog, toDeckInput } from '../../core/legality/evaluate';
import type { BanListFile, FormatsFile, LegalityData } from '../../core/legality/types';
import { REAL } from '../cards/testing/stand-in-fixtures';
import { addToZone, copiesInDeck, newDraft, zoneCount } from './editor-draft';
import { editorLegality } from './editor-legality';
import {
  GUIDE_STEPS,
  GUIDE_TEXT,
  addBlock,
  firstUnfinishedStep,
  fitsZone,
  guideAdd,
  guideAllows,
  guideMove,
  guideMoves,
  guideRemove,
  guideRules,
  isGuideStep,
  isUnfinished,
  mainCount,
  missingInDeck,
  missingOf,
  opensInGuide,
  removedCount,
  runeDown,
  runeUp,
  runesLine,
  runesOf,
  setChampion,
  setLegend,
  stepCount,
  stepOpen,
} from './guided-deck';

const DATA: LegalityData = { bans: banlistJson as unknown as BanListFile, formats: formatsJson as unknown as FormatsFile };
const TODAY = '2026-12-25';
const G = guideRules(DATA, REAL, TODAY)!;
const R = G.rules;
const KEYS = Object.keys(REAL.cards).sort();
const card = (k: string) => REAL.cards[k];
const fitting = (zone: DeckZone, legend: string | null) => KEYS.filter((k) => fitsZone(G, k, zone, legend));
const LEGENDS = fitting('legend', null);
const pairOf = (k: string) => [...card(k).domains!].sort().join('+');
/** One Legend of each domain pair. */
const PAIRS = [...new Map(LEGENDS.map((k) => [pairOf(k), k])).entries()];
const LEGEND = LEGENDS.find((k) => pairOf(k) === 'calm+mind')!;
const empty = () => newDraft(REAL.catalogVersion);
const withLegend = (k = LEGEND) => setLegend(G, empty(), card(k), REAL).deck;
const qty = (d: UserDeck, zone: DeckZone, k: string) => zoneEntries(d, zone).find((e) => e.cardKey === k)?.qty ?? 0;
const put = (d: UserDeck, zone: 'main' | 'sideboard' | 'battlefields' | 'runes', entries: [string, number][]): UserDeck => ({
  ...d,
  [zone]: entries.map(([cardKey, n]) => ({ cardKey, name: card(cardKey).name, qty: n })),
});

/** Adds the first cards that may be added until the zone takes no more. */
function fill(d: UserDeck, zone: 'main' | 'sideboard' | 'battlefields'): UserDeck {
  let out = d;
  for (const k of fitting(zone, d.legend!.cardKey)) for (let next = guideAdd(G, out, card(k), zone); next; next = guideAdd(G, out, card(k), zone)) out = next;
  return out;
}
const championOf = (legend: string) => fitting('champion', legend)[0];
const complete = (legend = LEGEND) => fill(fill(setChampion(G, withLegend(legend), card(championOf(legend))), 'main'), 'battlefields');

/** Every error of the evaluator that is not "too few cards". */
function errors(d: UserDeck): string[] {
  const r = evaluateLegality({ deck: toDeckInput(d), format: 'standard', asOf: TODAY }, legalityCatalog(REAL), DATA.bans, DATA.formats);
  return r.rules.flatMap((rule) =>
    rule.violations
      .filter((v) => v.severity === 'error' && !(typeof v.expected === 'number' && typeof v.actual === 'number' && v.actual < v.expected))
      .map((v) => `${rule.ruleId} ${v.message}`),
  );
}

/** A small seeded generator (mulberry32), so a failure can be repeated. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Guided deck: the cards that fit (DECK-156)', () => {
  it('DECK-156 AC 73 the Legend step shows only Legends, and nothing else fits before one is chosen', () => {
    expect(LEGENDS.length).toBeGreaterThan(50);
    expect(LEGENDS.every((k) => card(k).category === 'legend')).toBe(true);
    for (const z of ['champion', 'main', 'battlefields', 'runes', 'sideboard'] as const) expect(fitting(z, null)).toEqual([]);
  });

  it('DECK-156 AC 73 the Chosen Champion step shows only the Legend’s champion units, none Signature, for every Legend', () => {
    for (const l of LEGENDS) {
      const champs = fitting('champion', l);
      expect(champs.length, l).toBeGreaterThan(0);
      for (const k of champs) {
        expect(card(k).isChampionUnit, k).toBe(true);
        expect(card(k).isSignature, k).toBe(false);
        expect(card(k).championTag, k).toBe(card(l).championTag);
      }
    }
  });

  it('DECK-156 AC 73 Main Deck and Sideboard: units, spells and gear inside the domains, Signature cards only of the Legend’s champion; battlefields only battlefields', () => {
    for (const [, l] of PAIRS) {
      const main = fitting('main', l);
      expect(main.length, l).toBeGreaterThan(R.mainDeckSize);
      for (const k of main) {
        expect(['unit', 'spell', 'gear', 'champion'], k).toContain(card(k).category);
        expect(card(k).domains!.every((d) => card(l).domains!.includes(d)), k).toBe(true);
        if (card(k).isSignature) expect(card(k).championTag, k).toBe(card(l).championTag);
      }
      expect(fitting('sideboard', l)).toEqual(main);
      const fields = fitting('battlefields', l);
      expect(fields.length).toBeGreaterThan(R.battlefieldCount);
      expect(fields.every((k) => card(k).category === 'battlefield')).toBe(true);
    }
  });

  it('DECK-156 AC 73 no card banned today, outside a legal set, or with an unknown or token category shows in any step', () => {
    const shown = new Set(LEGENDS.flatMap((l) => ZONE_ORDER.flatMap((z) => fitting(z, l))));
    const all = evaluateLegality(
      { deck: { legend: null, chosenChampion: null, main: KEYS.map((name) => ({ name, qty: 1 })), sideboard: [], runes: [], battlefields: [] }, format: 'standard', asOf: TODAY },
      legalityCatalog(REAL),
      DATA.bans,
      DATA.formats,
    );
    const bad = all.rules.filter((r) => ['LEGAL-016', 'LEGAL-017', 'LEGAL-018'].includes(r.ruleId)).flatMap((r) => r.violations.map((v) => v.cardKey!));
    expect(bad.length).toBeGreaterThan(0);
    for (const k of bad) expect(shown.has(k), k).toBe(false);
    for (const k of shown) expect(['token', 'unknown'], k).not.toContain(card(k).category);
  });

  it('DECK-156 AC 73 a card whose ban starts later stays, marked "Ban soon"; from that day it is gone', () => {
    const k = fitting('main', LEGEND)[0];
    const bans = structuredClone(DATA.bans);
    const list = bans.lists.find((l) => l.format === 'standard')!;
    list.waves.push({ ...structuredClone(list.waves[0]), id: 'later', announced: '2026-12-20', effective: '2027-01-05', datesArePlaceholder: false, remove: [], add: [{ ...list.waves[0].add[0], name: card(k).name }] });
    const before = guideRules({ ...DATA, bans }, REAL, TODAY)!;
    expect([fitsZone(before, k, 'main', LEGEND), before.banSoon(k)]).toEqual([true, true]);
    expect(G.banSoon(k)).toBe(false);
    const after = guideRules({ ...DATA, bans }, REAL, '2027-01-05')!;
    expect([fitsZone(after, k, 'main', LEGEND), after.banSoon(k)]).toEqual([false, false]);
  });

  it('DECK-156 a card with unknown domains never fits; DECK-167 no rules without card, ban or format data', () => {
    const k = fitting('main', LEGEND)[0];
    const cat = { ...REAL, riot: undefined, cards: { ...REAL.cards, [k]: { ...card(k), domains: null } } };
    expect(fitsZone(guideRules(DATA, cat, TODAY)!, k, 'main', LEGEND)).toBe(false);
    expect(guideRules(null, REAL, TODAY)).toBeNull();
    expect(guideRules(DATA, null, TODAY)).toBeNull();
    expect(guideRules({ ...DATA, formats: { ...DATA.formats, formats: [] } }, REAL, TODAY)).toBeNull();
  });
});

describe('Guided deck: limits (DECK-158, DECK-159)', () => {
  it('DECK-159 AC 75 a card held at the copy limit in the whole deck: "Max", and nothing is added', () => {
    const [a] = fitting('main', LEGEND).filter((k) => !card(k).isSignature);
    const d = put(put(withLegend(), 'main', [[a, R.copyLimit! - 1]]), 'sideboard', [[a, 1]]);
    const max = { word: 'Max', text: '3 copies is the limit.' };
    expect(addBlock(G, d, a, 'main')).toEqual(max);
    expect(addBlock(G, d, a, 'sideboard')).toEqual(max);
    expect(guideAdd(G, d, card(a), 'main')).toBeNull();
  });

  it('DECK-159 AC 75 the Signature limit counts Main Deck and Sideboard together', () => {
    const l = LEGENDS.find((k) => fitting('main', k).filter((x) => card(x).isSignature).length >= 2)!;
    const [a, b] = fitting('main', l).filter((k) => card(k).isSignature);
    const d = put(put(withLegend(l), 'main', [[a, R.signatureLimit - 1]]), 'sideboard', [[a, 1]]);
    expect(addBlock(G, d, b, 'main')).toEqual({ word: 'Max', text: '3 Signature cards is the limit.' });
    expect(addBlock(G, d, b, 'sideboard')?.word).toBe('Max');
  });

  it('DECK-159 AC 75 a full Main Deck, battlefields and Sideboard read "Full" with their own sentences; "Max" wins over "Full"', () => {
    const d = fill(complete(), 'sideboard');
    expect([mainCount(d), zoneCount(d, 'battlefields'), zoneCount(d, 'sideboard')]).toEqual([R.mainDeckSize, R.battlefieldCount, R.sideboardMax]);
    const free = (z: 'main' | 'battlefields') => fitting(z, LEGEND).find((k) => copiesInDeck(d, k) === 0 && !card(k).isSignature)!;
    expect(addBlock(G, d, free('main'), 'main')).toEqual({ word: 'Full', text: 'Main Deck is full. Remove a card to add another.' });
    expect(addBlock(G, { ...d, champion: null }, free('main'), 'main')).toEqual({ word: 'Full', text: '1 spot is kept for your Chosen Champion.' });
    expect(addBlock(G, d, free('main'), 'sideboard')).toEqual({ word: 'Full', text: 'Sideboard is full. Remove a card to add another.' });
    expect(addBlock(G, d, free('battlefields'), 'battlefields')).toEqual({ word: 'Full', text: 'You have 3 battlefields. Remove one to add another.' });
    const held = d.main.find((e) => copiesInDeck(d, e.cardKey) === R.copyLimit)!.cardKey;
    expect(addBlock(G, d, held, 'main')?.word).toBe('Max');
  });

  it('DECK-158 (a) AC 75 with no Chosen Champion the Main Deck stops one short, and its spot is free for the champion', () => {
    const d = fill(withLegend(), 'main');
    expect(mainCount(d)).toBe(R.mainDeckSize - 1);
    expect(mainCount(setChampion(G, d, card(championOf(LEGEND))))).toBe(R.mainDeckSize);
  });

  it('DECK-159 battlefields have different names: the same one can’t be added twice', () => {
    const [b] = fitting('battlefields', LEGEND);
    const d = guideAdd(G, withLegend(), card(b), 'battlefields')!;
    expect(addBlock(G, d, b, 'battlefields')).not.toBeNull();
    expect(guideAdd(G, d, card(b), 'battlefields')).toBeNull();
  });

  it('DECK-159 the numbers come from the format data: with other sizes every limit and sentence follows', () => {
    const formats = structuredClone(DATA.formats);
    Object.assign(formats.formats.find((f) => f.id === 'standard')!.deckRules, { mainDeckSize: 30, copyLimit: 2, battlefieldCount: 2, sideboardMax: 4, runeDeckSize: 8, signatureLimit: 1 });
    const g = guideRules({ ...DATA, formats }, REAL, TODAY)!;
    const d = setLegend(g, empty(), card(LEGEND), REAL).deck;
    expect(d.runes.map((e) => e.qty)).toEqual([4, 4]);
    const [a] = fitting('main', LEGEND).filter((k) => !card(k).isSignature);
    expect(addBlock(g, put(d, 'main', [[a, 2]]), a, 'main')?.text).toBe('2 copies is the limit.');
    const fields = fitting('battlefields', LEGEND);
    expect(addBlock(g, put(d, 'battlefields', [[fields[0], 1], [fields[1], 1]]), fields[2], 'battlefields')?.text).toBe('You have 2 battlefields. Remove one to add another.');
    expect(stepCount(g, d, 'main')).toEqual({ count: 0, target: 30, complete: false });
  });

  it('DECK-159 AC 75 "Move to" lists only moves that leave an allowed deck', () => {
    const d = complete();
    const a = d.main.find((e) => e.qty > 1 && !card(e.cardKey).isChampionUnit && !card(e.cardKey).isSignature)!.cardKey;
    // Two or three copies fit in the empty Sideboard; nothing can go from there to a full Main Deck.
    expect(guideMoves(G, d, 'main', a)).toEqual({ all: ['sideboard'], one: ['sideboard'] });
    const swapped = fill(guideMove(d, 'main', a, 'sideboard', 1), 'main');
    expect(guideMoves(G, swapped, 'sideboard', a)).toEqual({ all: [], one: [] });
    // The Legend, battlefields and runes have nowhere to go.
    expect(guideMoves(G, d, 'legend', LEGEND)).toEqual({ all: [], one: [] });
    // Another champion of the same tag may move into the slot; the old one leaves.
    const two = LEGENDS.find((l) => fitting('champion', l).length > 1)!;
    const [c1, c2] = fitting('champion', two);
    const e = put(setChampion(G, withLegend(two), card(c1)), 'main', [[c2, 2]]);
    expect(guideMoves(G, e, 'main', c2).all).toContain('champion');
    const moved = guideMove(e, 'main', c2, 'champion', 'all');
    expect([moved.champion?.cardKey, qty(moved, 'main', c2), copiesInDeck(moved, c1)]).toEqual([c2, 1, 0]);
  });
});

describe('Guided deck: Legend, champion, runes (DECK-157, DECK-162, DECK-163)', () => {
  it('DECK-162 (a), (b) AC 78 a Calm and Mind Legend adds half the rune deck of each, and the line says so', () => {
    const d = withLegend();
    expect(d.runes.map((e) => [e.cardKey, e.qty]).sort()).toEqual([
      ['calm rune', 6],
      ['mind rune', 6],
    ]);
    expect(['6 Calm, 6 Mind', '6 Mind, 6 Calm']).toContain(runesLine(G, d));
    for (const l of LEGENDS) expect(zoneCount(withLegend(l), 'runes'), l).toBe(R.runeDeckSize);
    expect(runesLine(G, runeDown(G, put(d, 'runes', [['calm rune', 5]]), 'calm rune'))).toBeNull();
  });

  it('DECK-162 (c) AC 78 at the full size + takes one from the other rune and − gives one to it; the total stays', () => {
    let d = runeUp(G, withLegend(), 'calm rune')!;
    expect([qty(d, 'runes', 'calm rune'), qty(d, 'runes', 'mind rune')]).toEqual([7, 5]);
    d = runeDown(G, runeDown(G, d, 'calm rune'), 'calm rune');
    expect([qty(d, 'runes', 'calm rune'), qty(d, 'runes', 'mind rune')]).toEqual([5, 7]);
    while (qty(d, 'runes', 'mind rune') > 0) d = runeUp(G, d, 'calm rune')!;
    expect(d.runes).toEqual([{ cardKey: 'calm rune', name: card('calm rune').name, qty: R.runeDeckSize }]);
    expect(runeUp(G, d, 'calm rune')).toBeNull();
    expect(addBlock(G, d, 'calm rune', 'runes')?.text).toBe('12 runes is the limit.');
    // The other row comes back from 0.
    d = runeDown(G, d, 'calm rune', REAL);
    expect(qty(d, 'runes', 'mind rune')).toBe(1);
    expect(d.runes.find((e) => e.cardKey === 'mind rune')!.name).toBe(card('mind rune').name);
    // DECK-162 (e): Remove from deck on a full rune deck gives all of them to the other.
    expect(guideRemove(G, withLegend(), 'runes', 'calm rune', REAL).runes.map((e) => [e.cardKey, e.qty])).toEqual([['mind rune', R.runeDeckSize]]);
  });

  it('DECK-162 (d) AC 78 a deck short of runes: + adds up to the size, then takes from the other; − only lowers', () => {
    let d = put(withLegend(), 'runes', [['calm rune', 5], ['mind rune', 5]]);
    expect(qty(runeDown(G, d, 'calm rune'), 'runes', 'mind rune')).toBe(5);
    expect(zoneCount(runeDown(G, d, 'calm rune'), 'runes')).toBe(9);
    d = runeUp(G, runeUp(G, d, 'calm rune')!, 'calm rune')!;
    expect([qty(d, 'runes', 'calm rune'), qty(d, 'runes', 'mind rune')]).toEqual([7, 5]);
    d = runeUp(G, d, 'calm rune')!;
    expect([qty(d, 'runes', 'calm rune'), qty(d, 'runes', 'mind rune')]).toEqual([8, 4]);
  });

  it('DECK-157 AC 74 choosing a champion held at the limit moves one copy: from Main Deck first, then Sideboard', () => {
    const c = card(championOf(LEGEND));
    const d = put(withLegend(), 'main', [[c.cardKey, R.copyLimit!]]);
    const before = mainCount(d);
    const r = setChampion(G, d, c);
    expect([r.champion?.cardKey, qty(r, 'main', c.cardKey), mainCount(r)]).toEqual([c.cardKey, 2, before]);
    const mixed = setChampion(G, put(put(withLegend(), 'main', [[c.cardKey, 1]]), 'sideboard', [[c.cardKey, 2]]), c);
    expect([qty(mixed, 'main', c.cardKey), qty(mixed, 'sideboard', c.cardKey)]).toEqual([0, 2]);
    const side = setChampion(G, put(withLegend(), 'sideboard', [[c.cardKey, 3]]), c);
    expect(qty(side, 'sideboard', c.cardKey)).toBe(2);
    // Below the limit a copy is added.
    expect(qty(setChampion(G, put(withLegend(), 'main', [[c.cardKey, 2]]), c), 'main', c.cardKey)).toBe(2);
  });

  it('DECK-163 AC 79 a new champion: the old slot copy leaves, its Main Deck copies stay', () => {
    const l = LEGENDS.find((x) => fitting('champion', x).length > 1)!;
    const [a, b] = fitting('champion', l);
    const d = put(setChampion(G, withLegend(l), card(a)), 'main', [[a, 1]]);
    const r = setChampion(G, d, card(b));
    expect([r.champion?.cardKey, qty(r, 'main', a), copiesInDeck(r, a)]).toEqual([b, 1, 1]);
    expect(setChampion(G, r, card(b))).toBe(r);
  });

  it('DECK-163 AC 79 a new Legend removes exactly the cards that don’t fit, keeps the battlefields and sets the new runes', () => {
    const d = fill(complete(), 'sideboard');
    const next = LEGENDS.find((k) => pairOf(k) === 'body+order')!;
    const r = setLegend(G, d, card(next), REAL);
    const stay = [...d.main, ...d.sideboard].filter((e) => fitsZone(G, e.cardKey, 'main', next)).reduce((n, e) => n + e.qty, 0);
    const had = zoneCount(d, 'main') + zoneCount(d, 'sideboard');
    expect(r.cards).toBe(had - stay);
    expect(r.cards).toBeGreaterThan(0);
    expect(r.championGone).toBe(true);
    expect(removedCount(r)).toBe(r.cards + 1);
    expect(zoneCount(r.deck, 'main') + zoneCount(r.deck, 'sideboard')).toBe(stay);
    expect(r.deck.battlefields).toEqual(d.battlefields);
    expect(r.deck.runes.map((e) => e.cardKey).sort()).toEqual(['body rune', 'order rune']);
    expect(guideAllows(G, r.deck)).toBe(true);
    expect([GUIDE_TEXT.changeBody(14), GUIDE_TEXT.changeBody(1)]).toEqual(["14 cards don't fit and will be removed.", "1 card doesn't fit and will be removed."]);
  });

  it('DECK-163 AC 79 with only a champion and runes to lose no card is counted; a champion that still fits stays; the same Legend changes nothing', () => {
    const d = setChampion(G, withLegend(), card(championOf(LEGEND)));
    const other = LEGENDS.find((k) => card(k).championTag !== card(LEGEND).championTag)!;
    expect(setLegend(G, d, card(other), REAL)).toMatchObject({ cards: 0, championGone: true });
    expect(setLegend(G, d, card(LEGEND), REAL).deck).toBe(d);
    const twins = LEGENDS.flatMap((a) => LEGENDS.filter((b) => a !== b && card(a).championTag === card(b).championTag).map((b) => [a, b]));
    for (const [a, b] of twins) {
      const c = fitting('champion', a).find((k) => fitsZone(G, k, 'champion', b));
      if (!c) continue;
      expect(setLegend(G, setChampion(G, withLegend(a), card(c)), card(b), REAL).deck.champion?.cardKey).toBe(c);
    }
  });
});

describe('Guided deck: which one opens (DECK-152, DECK-153, DECK-154)', () => {
  it('DECK-153 (a) the step names, and a step that needs a Legend', () => {
    expect(GUIDE_STEPS.map(isGuideStep)).toEqual([true, true, true, true, true, true]);
    for (const v of ['runes', '', null, undefined, 'Main']) expect(isGuideStep(v)).toBe(false);
    expect(GUIDE_STEPS.map((s) => stepOpen(s, empty()))).toEqual([true, false, false, false, false, false]);
    expect(GUIDE_STEPS.every((s) => stepOpen(s, withLegend()))).toBe(true);
  });

  it('DECK-152 (c), (d) AC 72 the first unfinished step: champion, Main Deck, battlefields; only runes short: Review', () => {
    expect(firstUnfinishedStep(G, empty())).toBe('legend');
    let d = withLegend();
    expect(firstUnfinishedStep(G, d)).toBe('champion');
    d = setChampion(G, d, card(championOf(LEGEND)));
    expect(firstUnfinishedStep(G, d)).toBe('main');
    d = fill(d, 'main');
    expect(firstUnfinishedStep(G, d)).toBe('battlefields');
    d = fill(d, 'battlefields');
    expect([firstUnfinishedStep(G, d), isUnfinished(G, d)]).toEqual(['review', false]);
    const short = put(d, 'runes', [['calm rune', 6], ['mind rune', 4]]);
    expect([firstUnfinishedStep(G, short), isUnfinished(G, short), opensInGuide(G, short)]).toEqual(['review', true, true]);
  });

  it('DECK-154 the Sideboard is always complete, also empty; the Main Deck counts the champion', () => {
    const d = setChampion(G, withLegend(), card(championOf(LEGEND)));
    expect(stepCount(G, d, 'sideboard')).toEqual({ count: 0, target: R.sideboardMax, complete: true });
    expect(stepCount(G, d, 'main')).toEqual({ count: 1, target: R.mainDeckSize, complete: false });
    expect(stepCount(G, d, 'legend').complete).toBe(true);
  });

  it('DECK-152 (a), (b) AC 72 only an unfinished, allowed, Standard deck made with New deck opens in the guide', () => {
    const d = fill(withLegend(), 'main');
    expect(opensInGuide(G, d)).toBe(true); // also a friend's copy with no champion (DECK-148 stores 'manual')
    expect(opensInGuide(G, complete())).toBe(false); // finished
    expect(opensInGuide(G, { ...d, sourceFormat: 'riot-text' })).toBe(false); // imported
    expect(opensInGuide(G, { ...d, format: '2v2' })).toBe(false);
    expect(opensInGuide(G, { ...d, legend: null })).toBe(false);
    const [a, b] = fitting('main', LEGEND).filter((k) => !card(k).isSignature);
    expect(opensInGuide(G, put(d, 'main', [[a, 4]]))).toBe(false); // a fourth copy
    expect(opensInGuide(G, { ...d, main: [...d.main, { cardKey: b, name: b, qty: 1 }] })).toBe(false); // more than 39 with no champion
    expect(opensInGuide(G, put(d, 'main', [[a, 1]]))).toBe(true);
    expect(opensInGuide(G, { ...d, main: [{ cardKey: 'no such card', name: 'x', qty: 1 }] })).toBe(false);
    const banned = KEYS.find((k) => !G.playable(k) && card(k).category !== 'token')!;
    expect(opensInGuide(G, put(d, 'main', [[banned, 1]]))).toBe(false);
  });

  it('DECK-152 (a) DECK-164 AC 72 / H-1833 a deck with a card that breaks a rule never opens in the guide', () => {
    const l = LEGENDS.find((k) => fitting('main', k).filter((x) => card(x).isSignature).length >= 2)!;
    const base = setChampion(G, withLegend(l), card(championOf(l)));
    const plain = fitting('main', l).filter((k) => !card(k).isSignature && !card(k).isChampionUnit);
    const [s1, s2] = fitting('main', l).filter((k) => card(k).isSignature);
    const otherDomain = KEYS.find((k) => card(k).category === 'unit' && G.playable(k) && !card(k).isSignature && !card(k).isChampionUnit && card(k).domains?.length && !card(k).domains!.some((x) => card(l).domains!.includes(x)))!;
    const otherLegend = LEGENDS.find((k) => card(k).championTag !== card(l).championTag && pairOf(k) === pairOf(l)) ?? LEGENDS.find((k) => card(k).championTag !== card(l).championTag)!;
    const otherChampion = card(championOf(otherLegend));
    const bans = structuredClone(DATA.bans);
    const list = bans.lists.find((x) => x.format === 'standard')!;
    list.waves.push({ ...structuredClone(list.waves[0]), id: 'later', announced: '2026-12-01', effective: '2026-12-02', datesArePlaceholder: false, remove: [], add: [{ ...list.waves[0].add[0], name: card(plain[0]).name }] });
    const banned: LegalityData = { ...DATA, bans };
    const faults: [string, UserDeck, LegalityData][] = [
      ['banned', put(base, 'main', [[plain[0], 1]]), banned],
      ['wrong domain', put(base, 'main', [[otherDomain, 1]]), DATA],
      ['wrong champion', { ...base, champion: { cardKey: otherChampion.cardKey, name: otherChampion.name, qty: 1 } }, DATA],
      ['too many copies', put(base, 'main', [[plain[0], R.copyLimit! + 1]]), DATA],
      ['one Signature too many', put(base, 'main', [[s1, R.signatureLimit], [s2, 1]]), DATA],
    ];
    expect([opensInGuide(G, base), editorLegality(DATA, REAL, base, 'standard', TODAY).problems.filter((p) => p.cardKey)]).toEqual([true, []]);
    expect(opensInGuide(G, faults[0][1]), 'before its ban').toBe(true);
    for (const [what, d, data] of faults) {
      expect(opensInGuide(guideRules(data, REAL, TODAY)!, d), what).toBe(false);
      expect(editorLegality(data, REAL, d, 'standard', TODAY).problems.some((p) => p.cardKey !== null || what === 'one Signature too many'), what).toBe(true); // LEGAL-006 names no card
    }
  });

  it('DECK-153 (d) the draft the guide allows: an empty one; not cards without a Legend, 2v2, too many battlefields, runes or Sideboard cards', () => {
    expect(guideAllows(G, empty())).toBe(true);
    const [a] = fitting('main', LEGEND);
    expect(guideAllows(G, put(empty(), 'main', [[a, 1]]))).toBe(false);
    expect(guideAllows(G, { ...withLegend(), format: '2v2' })).toBe(false);
    const fields = fitting('battlefields', LEGEND);
    expect(guideAllows(G, put(withLegend(), 'battlefields', [[fields[0], 2]]))).toBe(false);
    expect(guideAllows(G, put(withLegend(), 'battlefields', fields.slice(0, 4).map((k) => [k, 1])))).toBe(false);
    expect(guideAllows(G, put(withLegend(), 'runes', [['calm rune', 13]]))).toBe(false);
    const eleven = fitting('sideboard', LEGEND).filter((k) => !card(k).isSignature).slice(0, 11);
    expect(guideAllows(G, put(withLegend(), 'sideboard', eleven.map((k) => [k, 1])))).toBe(false);
  });
});

describe('Guided deck: missing copies (DECK-161)', () => {
  it('DECK-161 (b) AC 77 missing = copies in the deck minus the free ones, never below 0', () => {
    expect([missingOf(0, 2), missingOf(3, 1)]).toEqual([0, 2]);
  });

  it('DECK-161 (b) DECK-164 AC 77 Missing is the sum over all cards, the Legend, champion and runes included', () => {
    const c = card(championOf(LEGEND));
    const d = put(setChampion(G, withLegend(), c), 'main', [[c.cardKey, 1]]);
    expect(missingInDeck(d, () => 0)).toBe(1 + 2 + R.runeDeckSize);
    expect(missingInDeck(d, (k) => (k === 'calm rune' ? 4 : k === c.cardKey ? 1 : 99))).toBe(2 + 1);
    expect(missingInDeck(d, () => 99)).toBe(0);
  });
});

describe('Guided deck agrees with SPEC-002 (DECK-156, AC 80)', () => {
  it('DECK-156 DECK-164 AC 80 / H-1833 cards added at random only through these functions give no legality error except for missing cards, and no problem that names a card', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const rnd = random(seed);
      const pick = <T>(xs: readonly T[]): T | undefined => xs[Math.floor(rnd() * xs.length)];
      let d = empty();
      const pools = new Map<string, string[]>();
      const pool = (z: DeckZone) => {
        const id = `${z}|${d.legend?.cardKey ?? ''}`;
        if (!pools.has(id)) pools.set(id, fitting(z, d.legend?.cardKey ?? null));
        return pools.get(id)!;
      };
      for (let i = 0; i < 160; i++) {
        const roll = rnd();
        if (!d.legend || roll < 0.02) d = setLegend(G, d, card(pick(LEGENDS)!), REAL).deck;
        else if (roll < 0.07) d = setChampion(G, d, card(pick(pool('champion'))!));
        else if (roll < 0.65) d = guideAdd(G, d, card(pick(pool('main'))!), 'main') ?? d;
        else if (roll < 0.78) d = guideAdd(G, d, card(pick(pool('sideboard'))!), 'sideboard') ?? d;
        else if (roll < 0.85) d = guideAdd(G, d, card(pick(pool('battlefields'))!), 'battlefields') ?? d;
        else if (roll < 0.92) {
          const r = pick(runesOf(G, d.legend.cardKey))!.cardKey;
          d = rnd() < 0.5 ? (runeUp(G, d, r, REAL) ?? d) : runeDown(G, d, r, REAL);
        } else {
          const zone = pick(['champion', 'main', 'sideboard'] as const)!;
          const e = pick(zoneEntries(d, zone));
          const moves = e ? guideMoves(G, d, zone, e.cardKey) : null;
          const to = moves && pick(moves.all);
          if (e && to) d = guideMove(d, zone, e.cardKey, to, 'all');
          else if (e && zone !== 'champion') d = guideRemove(G, d, zone, e.cardKey);
        }
        if (i % 8 === 0) {
          expect(errors(d), `seed ${seed}, step ${i}`).toEqual([]);
          expect(editorLegality(DATA, REAL, d, 'standard', TODAY).problems.filter((p) => p.cardKey !== null), `seed ${seed}, step ${i}`).toEqual([]);
        }
        expect(guideAllows(G, d), `seed ${seed}, step ${i}`).toBe(true);
      }
      expect(errors(d), `seed ${seed}`).toEqual([]);
    }
  });

  it('DECK-156 AC 80 card by card, for every Legend and zone, the guide shows a card exactly when the rule check has nothing against it', () => {
    const view = legalityCatalog(REAL);
    /** The cards of `keys` the rule check refuses, or can't vouch for, in this zone with this Legend. */
    const against = (legend: string, zone: 'main' | 'sideboard' | 'battlefields' | 'runes', keys: string[]) => {
      const none = { chosenChampion: null, main: [], sideboard: [], runes: [], battlefields: [] };
      const deck = { legend: card(legend).name, ...none, [zone]: keys.map((k) => ({ name: k, qty: 1 })) };
      const rules = evaluateLegality({ deck, format: 'standard', asOf: TODAY }, view, DATA.bans, DATA.formats).rules;
      const out = new Set(rules.flatMap((r) => r.violations.flatMap((v) => (v.severity === 'error' && v.cardKey ? [v.cardKey] : []))));
      const unsure = new Set(rules.flatMap((r) => (r.notEvaluatedItems ?? []).flatMap((i) => i.cardNames ?? [])));
      return new Set(keys.filter((k) => out.has(k) || unsure.has(view.cards[k].name)));
    };
    // Tokens can't be added to any deck (DECK-113), which the rule check doesn't look at.
    const keys = KEYS.filter((k) => card(k).category !== 'token');
    for (const l of LEGENDS) {
      for (const zone of ['main', 'sideboard', 'battlefields', 'runes'] as const) {
        const bad = against(l, zone, keys);
        expect(fitting(zone, l), `${l}, ${zone}`).toEqual(keys.filter((k) => !bad.has(k)));
      }
    }
    // The Chosen Champion is one card, so one check each: every Champion Unit and every Signature card.
    const candidates = keys.filter((k) => card(k).isChampionUnit || card(k).isSignature);
    for (const l of LEGENDS) {
      const ok = candidates.filter((k) => {
        const deck = { legend: card(l).name, chosenChampion: card(k).name, main: [], sideboard: [], runes: [], battlefields: [] };
        const rules = evaluateLegality({ deck, format: 'standard', asOf: TODAY }, view, DATA.bans, DATA.formats).rules;
        return !rules.some((r) => r.violations.some((v) => v.severity === 'error' && v.cardKey === k) || (r.notEvaluatedItems ?? []).some((i) => i.cardNames?.includes(view.cards[k].name)));
      });
      expect(fitting('champion', l), l).toEqual(ok);
    }
  });

  it('DECK-159 AC 75 a limit stops one more copy exactly when the rule check would refuse it, but for the kept champion spot and the strict Signature count', () => {
    const seen = { ok: 0, refused: 0, spot: 0, signature: 0 };
    for (let seed = 101; seed <= 106; seed++) {
      const rnd = random(seed);
      const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
      // Every other round has a Legend with two Signature cards or more: with one, the copy limit always comes first.
      const legend = pick(seed % 2 ? LEGENDS : LEGENDS.filter((l) => fitting('main', l).filter((k) => card(k).isSignature).length > 1));
      let d = withLegend(legend);
      const pools = { main: fitting('main', legend), sideboard: fitting('sideboard', legend), battlefields: fitting('battlefields', legend) };
      // Few cards, so the copy, Signature and zone limits are all met; the champion comes late, or not at all.
      const signature = pools.main.filter((k) => card(k).isSignature);
      const few = [...signature, championOf(legend), ...pools.main.filter((k) => !card(k).isSignature).slice(0, 18)];
      for (let i = 0; i < 260; i++) {
        if (i === 130 && seed % 2) d = setChampion(G, d, card(championOf(legend)));
        const zone = pick(['main', 'main', 'main', 'sideboard', 'battlefields'] as const);
        const k = zone === 'battlefields' ? pick(pools.battlefields) : signature.length > 0 && rnd() < 0.2 ? pick(signature) : pick(few);
        const forced = addToZone(d, card(k), zone).deck;
        const refused = errors(forced).length > 0;
        const blocked = addBlock(G, d, k, zone) !== null;
        if (blocked && !refused) {
          const spot = zone === 'main' && !d.champion && mainCount(forced) === R.mainDeckSize;
          const signatures = [...forced.main, ...forced.sideboard].reduce((n, e) => n + (card(e.cardKey).isSignature ? e.qty : 0), 0);
          const strict = card(k).isSignature === true && signatures > R.signatureLimit;
          expect(spot || strict, `seed ${seed}, step ${i}: ${k} in ${zone}`).toBe(true);
          seen[strict ? 'signature' : 'spot']++;
        } else {
          expect(blocked, `seed ${seed}, step ${i}: ${k} in ${zone}`).toBe(refused);
          seen[refused ? 'refused' : 'ok']++;
        }
        if (!blocked) d = forced;
      }
    }
    for (const [what, n] of Object.entries(seen)) expect(n, what).toBeGreaterThan(0);
  });

  it('DECK-154 DECK-156 AC 80 one Legend of each domain pair makes a deck that is "Legal in Standard"', () => {
    expect(PAIRS).toHaveLength(15);
    for (const [pair, legend] of PAIRS) {
      const d = fill(complete(legend), 'sideboard');
      const l = editorLegality(DATA, REAL, d, 'standard', TODAY);
      expect([l.label, l.problems, l.notChecked], `${pair}: ${displayName(card(legend))}`).toEqual(['Legal in Standard', [], []]);
    }
  });
});
