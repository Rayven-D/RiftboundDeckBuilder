/**
 * SPEC-006 P2, the guided New deck (H-1829): which decks open in the guide (DECK-152), the steps (DECK-154), which cards
 * fit and whether one more can be added (DECK-156, DECK-159), the Legend, Chosen Champion and rune changes (DECK-157,
 * DECK-162, DECK-163) and the missing copies (DECK-161). Pure: no Angular, no storage, no clock.
 *
 * Nothing here has a rule of its own: ban, set and printing checks are the SPEC-002 evaluator's own results
 * (LEGAL-016…018), domain and champion checks are its helpers, and every count comes from the format's `deckRules`.
 */
import { domainDisplayName } from '../../core/cards/display-names';
import { ZONE_ORDER, zoneEntries } from '../../core/decks';
import type { CardKey, CollectionCatalogView, DeckCard, DeckZone, PlayableCard, UserDeck } from '../../core/decks';
import { evaluateLegality, legalityCatalog, supportedFormat } from '../../core/legality/evaluate';
import { fits, isChampionUnit } from '../../core/legality/rules';
import type { DeckRules, LegalityCardView, LegalityData } from '../../core/legality/types';
import type { FormatId } from '../storage/records';
import { addToZone, copiesInDeck, entryOf, moveCard, ownershipText, removeEntry, setQty, totalCopies, zoneCount, type DraftZones } from './editor-draft';

// ---------------------------------------------------------------- steps (DECK-153, DECK-154)

export const GUIDE_STEPS = ['legend', 'champion', 'main', 'battlefields', 'sideboard', 'review'] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];
/** The steps that pick cards for a zone; a step's name is its zone's. */
export type CardStep = Exclude<GuideStep, 'review'>;

/** The guide always builds a Standard deck (DECK-151). */
export const GUIDE_FORMAT: FormatId = 'standard';

export const isGuideStep = (v: string | null | undefined): v is GuideStep => (GUIDE_STEPS as readonly string[]).includes(v ?? '');

/** DECK-153 (a): a step can show for this draft: every step but Legend needs a Legend. */
export const stepOpen = (step: GuideStep, draft: DraftZones): boolean => step === 'legend' || draft.legend !== null;

export const GUIDE_TEXT = {
  chooseLegend: 'Choose a Legend first.',
  chooseChampion: 'Choose a new Chosen Champion.',
  nowChampion: (name: string) => `${name} is now your Chosen Champion.`,
  championSpot: '1 spot is kept for your Chosen Champion.',
  mainFull: 'Main Deck is full. Remove a card to add another.',
  battlefieldsFull: (n: number) => `You have ${n} battlefields. Remove one to add another.`,
  sideboardFull: 'Sideboard is full. Remove a card to add another.',
  copies: (n: number) => (n === 1 ? '1 copy is the limit.' : `${n} copies is the limit.`),
  signatures: (n: number) => (n === 1 ? '1 Signature card is the limit.' : `${n} Signature cards is the limit.`),
  runes: (n: number) => `${n} runes is the limit.`,
  changeTitle: (name: string) => `Change Legend to ${name}?`,
  changeBody: (n: number) => (n === 1 ? "1 card doesn't fit and will be removed." : `${n} cards don't fit and will be removed.`),
  change: 'Change Legend',
  kept: 'Earlier deck kept.',
  startOver: 'Start over',
  missing: (n: number) => `${n} missing`,
} as const;

// ---------------------------------------------------------------- the rules for one day's data

/** What the guide needs from the card, ban and format data; built once per (data, catalog, day). */
export interface GuideRules {
  readonly rules: DeckRules;
  readonly cards: Readonly<Record<CardKey, LegalityCardView>>;
  /** Passes LEGAL-016, LEGAL-017 and LEGAL-018 today, for certain. */
  playable(cardKey: CardKey): boolean;
  /** Has a ban that starts later ("Ban soon"). */
  banSoon(cardKey: CardKey): boolean;
}

/** The rules of SPEC-002 that look at one card alone, whatever the rest of the deck. */
const CARD_RULES: ReadonlySet<string> = new Set(['LEGAL-016', 'LEGAL-017', 'LEGAL-018']);

/** null = the format has no usable rules (the guide then can't promise legal cards, DECK-167). */
export function guideRules(data: LegalityData | null, catalog: CollectionCatalogView | null, asOf: string): GuideRules | null {
  const format = data ? supportedFormat(data.formats, GUIDE_FORMAT) : null;
  if (!data || !catalog || !format) return null;
  const view = legalityCatalog(catalog);
  // Every card once, by its key: the evaluator then says which ones fail (or can't pass) the one-card rules.
  const main = Object.keys(view.cards).map((name) => ({ name, qty: 1 }));
  const all = evaluateLegality(
    { deck: { legend: null, chosenChampion: null, main, sideboard: [], runes: [], battlefields: [] }, format: GUIDE_FORMAT, region: 'global', asOf },
    view,
    data.bans,
    data.formats,
  );
  const outKeys = new Set<string>();
  const outNames = new Set<string>();
  for (const r of all.rules) {
    if (!CARD_RULES.has(r.ruleId)) continue;
    for (const v of r.violations) if (v.cardKey) outKeys.add(v.cardKey);
    for (const i of r.notEvaluatedItems ?? []) for (const n of i.cardNames ?? []) outNames.add(n);
  }
  const soon = new Set(all.upcomingBans.filter((b) => b.change === 'ban').map((b) => b.cardKey));
  return {
    rules: format.deckRules,
    cards: view.cards,
    playable: (k) => {
      const c = view.cards[k];
      return !!c && !outKeys.has(k) && !outNames.has(c.name);
    },
    banSoon: (k) => soon.has(k),
  };
}

// ---------------------------------------------------------------- which cards fit (DECK-156)

/** DECK-156: may this card be in this zone, with this Legend? `legend` null = none chosen: only Legends fit. */
export function fitsZone(g: GuideRules, cardKey: CardKey, zone: DeckZone, legend: CardKey | null): boolean {
  const card = g.cards[cardKey];
  if (!card || !g.playable(cardKey) || card.domains === null) return false;
  if (zone === 'legend') return card.category === 'legend';
  const lead = legend ? (g.cards[legend] ?? null) : null;
  if (!lead?.domains || fits(card, lead.domains) !== true) return false;
  const sameChampion = card.championTag !== null && card.championTag === lead.championTag;
  switch (zone) {
    case 'champion':
      return isChampionUnit(card) === true && card.isSignature === false && sameChampion;
    case 'battlefields':
      return card.category === 'battlefield';
    case 'runes':
      return card.category === 'rune';
    default:
      if (!MAIN_CATEGORIES.has(card.category)) return false;
      return card.isSignature === false || (card.isSignature === true && sameChampion);
  }
}

const MAIN_CATEGORIES: ReadonlySet<PlayableCard['category']> = new Set<PlayableCard['category']>(['champion', 'unit', 'spell', 'gear']);

// ---------------------------------------------------------------- limits (DECK-158, DECK-159)

/** Why one more copy can't be added: the word on the button and the sentence a press shows. */
export interface AddBlock {
  readonly word: 'Max' | 'Full';
  readonly text: string;
}

const isSignature = (g: GuideRules, k: CardKey) => g.cards[k]?.isSignature === true;

function signatureCount(g: GuideRules, d: DraftZones): number {
  return [...d.main, ...d.sideboard, ...(d.champion ? [d.champion] : [])].reduce((n, e) => n + (isSignature(g, e.cardKey) ? e.qty : 0), 0);
}

/** LEGAL-003: the Main Deck count, the Chosen Champion included. */
export const mainCount = (d: DraftZones): number => zoneCount(d, 'main') + zoneCount(d, 'champion');

/** The most Main Deck cards besides the champion slot: that slot's spot is kept while it is empty (DECK-158 (a)). */
const mainRoom = (g: GuideRules): number => (g.rules.mainDeckSizeMode === 'exact' ? g.rules.mainDeckSize - 1 : Infinity);

/** DECK-159: null = one more copy may go into `zone`. The card fits there (`fitsZone`); "Max" wins over "Full". */
export function addBlock(g: GuideRules, d: DraftZones, cardKey: CardKey, zone: DeckZone): AddBlock | null {
  const r = g.rules;
  switch (zone) {
    case 'main':
    case 'sideboard': {
      if (r.copyLimit !== null && copiesInDeck(d, cardKey) >= r.copyLimit) return { word: 'Max', text: GUIDE_TEXT.copies(r.copyLimit) };
      if (isSignature(g, cardKey) && signatureCount(g, d) >= r.signatureLimit) return { word: 'Max', text: GUIDE_TEXT.signatures(r.signatureLimit) };
      if (zone === 'main') return zoneCount(d, 'main') >= mainRoom(g) ? { word: 'Full', text: d.champion ? GUIDE_TEXT.mainFull : GUIDE_TEXT.championSpot } : null;
      return zoneCount(d, 'sideboard') >= r.sideboardMax ? { word: 'Full', text: GUIDE_TEXT.sideboardFull } : null;
    }
    case 'battlefields':
      if (entryOf(d, 'battlefields', cardKey)) return { word: 'Max', text: GUIDE_TEXT.copies(1) }; // LEGAL-011
      return zoneCount(d, 'battlefields') >= r.battlefieldCount ? { word: 'Full', text: GUIDE_TEXT.battlefieldsFull(r.battlefieldCount) } : null;
    case 'runes':
      return runeUp(g, d as UserDeck, cardKey) === null ? { word: 'Full', text: GUIDE_TEXT.runes(r.runeDeckSize) } : null;
    default:
      return null; // Legend and champion are chosen, never counted up
  }
}

/** Adds one copy when the card fits and no limit stops it; null = not added. */
export function guideAdd(g: GuideRules, d: UserDeck, card: { cardKey: CardKey; name: string }, zone: 'main' | 'sideboard' | 'battlefields'): UserDeck | null {
  if (!fitsZone(g, card.cardKey, zone, d.legend?.cardKey ?? null) || addBlock(g, d, card.cardKey, zone)) return null;
  return addToZone(d, card, zone).deck;
}

/**
 * DECK-152 (a), DECK-153 (d): the draft holds only cards and counts the guide allows. An empty draft does; one with
 * cards but no Legend does not.
 */
export function guideAllows(g: GuideRules, d: UserDeck): boolean {
  if (d.format !== GUIDE_FORMAT) return false;
  const legend = d.legend?.cardKey ?? null;
  if (!legend) return totalCopies(d) === 0;
  const r = g.rules;
  for (const zone of ZONE_ORDER) for (const e of zoneEntries(d, zone)) if (!fitsZone(g, e.cardKey, zone, legend)) return false;
  if (zoneCount(d, 'main') > mainRoom(g) || zoneCount(d, 'sideboard') > r.sideboardMax || zoneCount(d, 'runes') > r.runeDeckSize) return false;
  if (zoneCount(d, 'battlefields') > r.battlefieldCount || d.battlefields.some((e) => copiesInDeck(d, e.cardKey) > 1)) return false;
  if (r.copyLimit !== null) {
    const limit = r.copyLimit;
    if ([...d.main, ...d.sideboard].some((e) => copiesInDeck(d, e.cardKey) > limit)) return false;
  }
  return signatureCount(g, d) <= r.signatureLimit;
}

// ---------------------------------------------------------------- unfinished, and which one opens (DECK-152)

/** DECK-154: a step's count, its size, and whether it is complete. Review has no count. */
export function stepCount(g: GuideRules, d: DraftZones, step: CardStep): { readonly count: number; readonly target: number; readonly complete: boolean } {
  const r = g.rules;
  const of = (count: number, target: number) => ({ count, target, complete: count >= target });
  switch (step) {
    case 'legend':
    case 'champion':
      return of(zoneCount(d, step), 1);
    case 'main':
      return of(mainCount(d), r.mainDeckSize);
    case 'battlefields':
      return of(zoneCount(d, step), r.battlefieldCount);
    case 'sideboard':
      return { ...of(zoneCount(d, step), r.sideboardMax), complete: true };
  }
}

/** DECK-152 (d): the step to open at. Only runes short, or nothing short: Review. */
export function firstUnfinishedStep(g: GuideRules, d: DraftZones): GuideStep {
  return (['legend', 'champion', 'main', 'battlefields'] as const).find((s) => !stepCount(g, d, s).complete) ?? 'review';
}

/** DECK-152 (c). */
export function isUnfinished(g: GuideRules, d: DraftZones): boolean {
  return firstUnfinishedStep(g, d) !== 'review' || zoneCount(d, 'runes') < g.rules.runeDeckSize;
}

/** DECK-152 (a), DECK-167: what can be said of a saved deck before the rules are loaded. */
export const mayOpenInGuide = (stored: UserDeck): boolean => stored.sourceFormat === 'manual' && stored.format === GUIDE_FORMAT && stored.legend !== null;

/** DECK-152 (a): a saved deck opens in the guide; any other opens the full editor. */
export const opensInGuide = (g: GuideRules, stored: UserDeck): boolean => mayOpenInGuide(stored) && guideAllows(g, stored) && isUnfinished(g, stored);

// ---------------------------------------------------------------- runes (DECK-162)

/** The rune cards of a Legend, one per domain, in the Legend's domain order. */
export function runesOf(g: GuideRules, legend: CardKey | null): LegalityCardView[] {
  const domains = (legend && g.cards[legend]?.domains) || [];
  const all = Object.values(g.cards).filter((c) => fitsZone(g, c.cardKey, 'runes', legend));
  return domains.flatMap((d) => all.find((c) => c.domains?.length === 1 && c.domains[0] === d) ?? []);
}

/** The rune deck shared out evenly over the Legend's rune cards; an odd one goes to the first. */
function evenRunes(g: GuideRules, catalog: CollectionCatalogView, legend: CardKey): DeckCard[] {
  const runes = runesOf(g, legend);
  const size = g.rules.runeDeckSize;
  return runes
    .map((c, i) => ({
      cardKey: c.cardKey,
      name: catalog.cards[c.cardKey]?.name ?? c.name,
      qty: Math.floor(size / runes.length) + (i < size % runes.length ? 1 : 0),
    }))
    .filter((e) => e.qty > 0);
}

const otherRune = (g: GuideRules, d: UserDeck, cardKey: CardKey, held: boolean) =>
  runesOf(g, d.legend?.cardKey ?? null).find((c) => c.cardKey !== cardKey && (!held || entryOf(d, 'runes', c.cardKey) !== null)) ?? null;

const nameIn = (d: UserDeck, catalog: CollectionCatalogView | null, k: CardKey, fallback: string) =>
  entryOf(d, 'runes', k)?.name ?? catalog?.cards[k]?.name ?? fallback;

/** DECK-162 (c), (d): one more of a rune: added below the rune deck's size, else taken from the other. null = can't. */
export function runeUp(g: GuideRules, d: UserDeck, cardKey: CardKey, catalog: CollectionCatalogView | null = null): UserDeck | null {
  const card = { cardKey, name: nameIn(d, catalog, cardKey, g.cards[cardKey]?.name ?? cardKey) };
  if (zoneCount(d, 'runes') < g.rules.runeDeckSize) return addToZone(d, card, 'runes').deck;
  const other = otherRune(g, d, cardKey, true);
  if (!other) return null;
  const less = setQty(d, 'runes', other.cardKey, entryOf(d, 'runes', other.cardKey)!.qty - 1);
  return addToZone(less, card, 'runes').deck;
}

/** DECK-162 (c), (d): `by` fewer of a rune; at the full size the other one gets them, below it the total drops. */
export function runeDown(g: GuideRules, d: UserDeck, cardKey: CardKey, catalog: CollectionCatalogView | null = null, by = 1): UserDeck {
  const e = entryOf(d, 'runes', cardKey);
  if (!e) return d;
  const n = Math.min(by, e.qty);
  let out = setQty(d, 'runes', cardKey, e.qty - n);
  const other = zoneCount(d, 'runes') >= g.rules.runeDeckSize ? otherRune(g, d, cardKey, false) : null;
  if (!other) return out;
  const card = { cardKey: other.cardKey, name: nameIn(d, catalog, other.cardKey, other.name) };
  for (let i = 0; i < n; i++) out = addToZone(out, card, 'runes').deck;
  return out;
}

/** "6 Calm, 6 Mind"; null when the rune deck is not full (DECK-162 (b)). */
export function runesLine(g: GuideRules, d: DraftZones): string | null {
  if (zoneCount(d, 'runes') < g.rules.runeDeckSize) return null;
  return d.runes.map((e) => `${e.qty} ${domainDisplayName(g.cards[e.cardKey]?.domains?.[0] ?? e.name)}`).join(', ');
}

// ---------------------------------------------------------------- Legend and Chosen Champion (DECK-157, DECK-163)

export interface LegendChange {
  readonly deck: UserDeck;
  /** Main Deck and Sideboard copies that go; more than 0 asks first. */
  readonly cards: number;
  readonly championGone: boolean;
}

/** DECK-163: the draft with this Legend; its cards that don't fit are out, the runes are the new Legend's. */
export function setLegend(g: GuideRules, d: UserDeck, card: { cardKey: CardKey; name: string }, catalog: CollectionCatalogView): LegendChange {
  if (d.legend?.cardKey === card.cardKey) return { deck: d, cards: 0, championGone: false };
  const stays = (zone: DeckZone) => (e: DeckCard) => fitsZone(g, e.cardKey, zone, card.cardKey);
  const main = d.main.filter(stays('main'));
  const sideboard = d.sideboard.filter(stays('sideboard'));
  const champion = d.champion && stays('champion')(d.champion) ? d.champion : null;
  const deck: UserDeck = {
    ...d,
    legend: { cardKey: card.cardKey, name: card.name, qty: 1 },
    champion,
    main,
    sideboard,
    battlefields: d.battlefields.filter(stays('battlefields')),
    runes: evenRunes(g, catalog, card.cardKey),
  };
  return {
    deck,
    cards: zoneCount(d, 'main') + zoneCount(d, 'sideboard') - zoneCount(deck, 'main') - zoneCount(deck, 'sideboard'),
    championGone: d.champion !== null && champion === null,
  };
}

/** The number in the warning: every copy that goes, the champion's included (DECK-163). */
export const removedCount = (c: LegendChange): number => c.cards + (c.championGone ? 1 : 0);

/**
 * DECK-157, DECK-163: this card in the champion slot; the old one leaves the deck. At the copy limit one of its copies
 * moves there instead of a new one: from Main Deck first, then Sideboard.
 */
export function setChampion(g: GuideRules, d: UserDeck, card: { cardKey: CardKey; name: string }): UserDeck {
  if (d.champion?.cardKey === card.cardKey) return d;
  let out: UserDeck = { ...d, champion: null };
  if (g.rules.copyLimit !== null && copiesInDeck(out, card.cardKey) >= g.rules.copyLimit) {
    const from = entryOf(out, 'main', card.cardKey) ? 'main' : 'sideboard';
    out = setQty(out, from, card.cardKey, entryOf(out, from, card.cardKey)!.qty - 1);
  }
  return { ...out, champion: { cardKey: card.cardKey, name: card.name, qty: 1 } };
}

// ---------------------------------------------------------------- Move to (DECK-159)

/** The draft after a guide move; into Chosen Champion the old one leaves (DECK-163), unlike the full editor. */
export function guideMove(d: UserDeck, from: DeckZone, cardKey: CardKey, to: DeckZone, count: number | 'all'): UserDeck {
  return moveCard(to === 'champion' ? { ...d, champion: null } : d, from, cardKey, to, count).deck;
}

/** DECK-159: the zones "Move to" (all copies) and "Move 1 to" may list: only moves that leave an allowed deck. */
export function guideMoves(g: GuideRules, d: UserDeck, from: DeckZone, cardKey: CardKey): { readonly all: readonly DeckZone[]; readonly one: readonly DeckZone[] } {
  if (from !== 'champion' && from !== 'main' && from !== 'sideboard') return { all: [], one: [] };
  const targets = (['champion', 'main', 'sideboard'] as const).filter((z) => z !== from && (z !== 'champion' || d.champion?.cardKey !== cardKey));
  const ok = (count: number | 'all') => targets.filter((z) => guideAllows(g, guideMove(d, from, cardKey, z, count)));
  return { all: ok('all'), one: ok(1).filter((z) => z !== 'champion') };
}

/** One entry taken out of the deck list; a rune's copies go to the other rune while the rune deck is full (DECK-162 (e)). */
export function guideRemove(g: GuideRules, d: UserDeck, zone: DeckZone, cardKey: CardKey, catalog: CollectionCatalogView | null = null): UserDeck {
  return zone === 'runes' ? runeDown(g, d, cardKey, catalog, entryOf(d, zone, cardKey)?.qty ?? 0) : removeEntry(d, zone, cardKey);
}

// ---------------------------------------------------------------- ownership (DECK-160, DECK-161)

/** DECK-161 (b): the copies of a card the user has no free copy for. */
export const missingOf = (inDeck: number, free: number): number => Math.max(0, inDeck - free);

/** DECK-164 (4): Missing on Review = the sum over every card of the deck. */
export function missingInDeck(d: DraftZones, free: (cardKey: CardKey) => number): number {
  const keys = new Set(ZONE_ORDER.flatMap((z) => zoneEntries(d as UserDeck, z).map((e) => e.cardKey)));
  return [...keys].reduce((n, k) => n + missingOf(copiesInDeck(d, k), free(k)), 0);
}

/** DECK-160 (e), DECK-161 (a): the DECK-125 parts, then "2 in deck" also for a card not owned, then "1 missing". */
export function guideOwnership(owned: number, inDeck: number, free: number): readonly string[] {
  const missing = missingOf(inDeck, free);
  const parts = [...ownershipText(owned, inDeck, free)];
  if (owned <= 0 && inDeck > 0) parts.push(`${inDeck} in deck`);
  return missing > 0 ? [...parts, GUIDE_TEXT.missing(missing)] : parts;
}
