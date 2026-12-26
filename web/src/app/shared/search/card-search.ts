/**
 * SPEC-014 Card Search and Filters (v0.4.1): the one query model every host uses (SEARCH-001), as pure functions of the
 * host's base set, set data, ban data and ownership (SEARCH-006). No Angular, no storage, no clock. Built and tested on
 * fixture values (SEARCH-007); a group whose field has no values in the base set is hidden (SEARCH-004).
 *
 * As built (H-710, see brain/05-Services/API Contracts.md "Card search"):
 * - Every multi-select value is a string token, numbers too (`'2'`, `'7plus'`, `'_unknown'`), so one code path reads,
 *   matches, chips and writes them to the URL.
 * - The base set is a list of `SearchItem`s (one per result: a card, or a Collection entry with its own printing), so
 *   the host decides the result unit (SEARCH-002). Sorting stays with the host (Collection's COLL-108 sorts).
 * - Cost is the Energy row (`energy`) and the Power row (`power`); `stats.cost` has no row (SEARCH-026, `unverified`).
 */
import { displayName, domainDisplayName, sameSlug, slugDisplayName } from '../../core/cards/display-names';
import { looseKey, nameKey } from '../../core/cards/name-key';
import { parseCardNumber, printingMatchesNumber } from './card-number';
import { tagMatcher } from './card-tag';
import { makePrintingComparator } from '../collection/printing-sort';
import type { CardCategory, CardSet, CollectionCatalogView, PlayableCard, Printing, VariantKind } from '../../core/decks';
import type { StoredTags } from '../storage/records';

// ---------------------------------------------------------------- shapes

/**
 * `trade`: the SPEC-019 trade pickers' add mode (H-864, brief H-830 §7.2; *default, proposed*, not yet in SPEC-014).
 * `collection-add`: the Collection Add menu's "Search for a card" (SEARCH-065, H-1106), one result per printing.
 */
export type CardSearchHost = 'deck-editor' | 'collection' | 'wishlist' | 'trade' | 'collection-add';

/** Multi-select groups: OR within the group (SEARCH-040), values are string tokens. */
export type MultiGroupId =
  | 'domain'
  | 'cat'
  | 'type'
  | 'rarity'
  | 'energy'
  | 'power'
  | 'might'
  | 'set'
  | 'kw'
  | 'champ'
  | 'sig'
  | 'preview'
  | 'variant'
  | 'artist'
  | 'tag';
/** One-of groups with a default "All". */
export type ChoiceGroupId = 'ban' | 'owned';
export type FilterGroupId = MultiGroupId | ChoiceGroupId;

export type BanState = 'banned' | 'upcoming' | 'not-banned' | 'unknown';

/** The filter part of SPEC-014 `CardSearchQuery` (the name text and the sort are the host's state). */
export interface CardFilters {
  /** SEARCH-011: off by default (RJ 2026-11-28). */
  readonly includeRulesText: boolean;
  /** Values may hold `_none` (No domain) and `_unknown`. */
  readonly domain: { readonly values: readonly string[]; readonly mode: 'any' | 'fits' };
  readonly cat: readonly string[];
  readonly type: readonly string[];
  readonly rarity: readonly string[];
  /** Cost group rows (SEARCH-026): `'0'`…`'6'`, `'7plus'`, `'_unknown'`. */
  readonly energy: readonly string[];
  readonly power: readonly string[];
  readonly might: readonly string[];
  readonly set: readonly string[];
  readonly kw: { readonly values: readonly string[]; readonly mode: 'any' | 'all' };
  readonly champ: readonly string[];
  readonly sig: readonly string[];
  readonly preview: readonly string[];
  readonly variant: readonly string[];
  readonly artist: readonly string[];
  /** SEARCH-036 (H-1027): the user's own tag ids, OR; Collection and deck editor only. */
  readonly tag: readonly string[];
  readonly ban: 'all' | 'hide' | 'only';
  readonly owned: 'all' | 'owned' | 'not-owned';
}

export interface CardSearchQuery extends CardFilters {
  /** SEARCH-010: the name field (empty = no filter). */
  readonly text: string;
}

/** One result of the base set: a card (card-level hosts) or a Collection entry (its own printing, or none). */
export interface SearchItem {
  /** `cardKey` (card-level) or the entry id (Collection). */
  readonly id: string;
  /** Collection: the stored tag targets whose tags the entry carries (SEARCH-036 (d), CARD-088), when not only `id`. */
  readonly tagTargets?: readonly string[];
  readonly card: PlayableCard;
  /**
   * Card-level: every printing of the card (a printing-level filter matches when any does, SEARCH-002). Entry: the
   * entry's own printing; empty for unassigned and missing-printing entries, so printing-level fields are Unknown.
   */
  readonly printings: readonly Printing[];
  /** SEARCH-015: printings a number query is checked against, when not `printings` (a Wishlist "Any" entry: every printing of its card). */
  readonly numberPrintings?: readonly Printing[];
}

export interface CardSearchInput {
  readonly host: CardSearchHost;
  /** The base set (SEARCH-002, SEARCH-037, SEARCH-061). */
  readonly items: readonly SearchItem[];
  readonly sets: readonly CardSet[];
  /** SPEC-003 quantity per card (any printing); only hosts with the Owned group read it (SEARCH-034). A friend's
   *  wishlist answers per entry (`itemId`, SPEC-018 FRND-058 (e)). */
  readonly ownedQuantity?: (cardKey: string, itemId: string) => number;
  /** SPEC-002 `banStatus` for today in the host's format; null = ban data not loaded (group hidden, SEARCH-033). */
  readonly banStatus: ((cardKey: string) => BanState) | null;
  /** SEARCH-036: the account's SPEC-007 tags and assignments; null or missing = not loaded (Your tags hidden). */
  readonly tags?: StoredTags | null;
  /**
   * SEARCH-036 (e), deck editor: the card's owned tag targets (`p:<printingId>` with count >= 1, `u:<cardKey>` with
   * unassigned copies, and the other ids of those printings, CARD-088; dormant assignments are not targets). The Collection
   * host needs none: its items carry their targets.
   */
  readonly ownedTargets?: (cardKey: string) => readonly string[];
}

export interface FilterOption {
  readonly value: string;
  readonly label: string;
  /** Results in the base set with this value (SEARCH-042; the user's own counts). */
  readonly count: number;
}

export interface FilterGroup {
  readonly id: FilterGroupId;
  /** Button / section label. */
  readonly label: string;
  readonly kind: 'multi' | 'stat' | 'choice';
  /** Under More (SEARCH-020…037 placement). */
  readonly more: boolean;
  readonly options: readonly FilterOption[];
}

export interface CardSearchResult {
  /** Ids of the matching items, in base-set order (the host sorts). */
  readonly results: string[];
  /** Size of the base set. */
  readonly total: number;
  /** Only the groups with data (SEARCH-004), in display order. */
  readonly groups: readonly FilterGroup[];
}

// ---------------------------------------------------------------- hosts (SEARCH-060…062)

/** Groups each host can show, in display order: the main row, then More's sections (brief A3). */
export const HOST_GROUPS: Readonly<Record<CardSearchHost, readonly FilterGroupId[]>> = {
  collection: [
    'domain', 'cat', 'rarity', 'energy', 'power', 'might', 'set', 'kw',
    'ban', 'champ', 'sig', 'preview', 'variant', 'artist', 'type', 'tag',
  ],
  'deck-editor': [
    'domain', 'cat', 'rarity', 'energy', 'power', 'might', 'set', 'kw',
    'owned', 'ban', 'champ', 'sig', 'preview', 'type', 'tag',
  ],
  wishlist: [
    'domain', 'cat', 'rarity', 'energy', 'power', 'might', 'set', 'kw',
    'owned', 'ban', 'champ', 'sig', 'preview', 'variant', 'artist', 'type',
  ],
  // Brief H-830 §7.2: name search, Domain, Type and Set; Owned is off (everything listed is owned).
  trade: ['domain', 'cat', 'set'],
  // SEARCH-065 (c): Domain, Type, Set and Variant on the main row; More holds only "Include rules text".
  'collection-add': ['domain', 'cat', 'set', 'variant'],
};

/** Groups a host shows on the main row beyond `MAIN` (SEARCH-065 (c): Variant is a main-row group there). */
const HOST_MAIN: Partial<Record<CardSearchHost, ReadonlySet<FilterGroupId>>> = {
  'collection-add': new Set(['variant']),
};
// SEARCH-036 (f): Your tags ('tag') is in the Collection and the deck editor only; never the Wishlist or trade hosts.

/** Every group in display order (for chips counted without a host's groups). */
const ALL_GROUPS: readonly FilterGroupId[] = [...HOST_GROUPS.wishlist, 'tag'];

const MAIN: ReadonlySet<FilterGroupId> = new Set(['domain', 'cat', 'rarity', 'energy', 'power', 'might', 'set', 'kw']);

export const GROUP_LABEL: Readonly<Record<FilterGroupId, string>> = {
  domain: 'Domain',
  cat: 'Type',
  type: 'Card type as printed',
  rarity: 'Rarity',
  energy: 'Energy',
  power: 'Power',
  might: 'Might',
  set: 'Set',
  kw: 'Keywords',
  champ: 'Champion Unit',
  sig: 'Signature',
  preview: 'Preview',
  variant: 'Variant',
  artist: 'Artist',
  ban: 'Ban status',
  owned: 'Owned',
  tag: 'Your tags',
};

/** The editor's base set leaves out tokens (SEARCH-037; SAMPLE-only cards wait on SPEC-001 CARD-044). */
export function catalogItems(catalog: CollectionCatalogView, host: CardSearchHost): SearchItem[] {
  const items: SearchItem[] = [];
  for (const card of Object.values(catalog.cards)) {
    if (host === 'deck-editor' && card.category === 'token') continue;
    const printings = card.printingIds.map((id) => catalog.printings[id]).filter((p): p is Printing => !!p);
    items.push({ id: card.cardKey, card, printings });
  }
  return items;
}

/**
 * SEARCH-065 (b) (RJ: "Per printing"): the `collection-add` base set, one item per printing of the whole catalog
 * (tokens included; SAMPLE-only cards have no marker yet, COLL-110 (b)). The id is the `printingId`; printing-level
 * groups and the number search read that printing only. Order: name, then printing order (CARD-070).
 */
export function printingItems(catalog: CollectionCatalogView): SearchItem[] {
  const order = makePrintingComparator(catalog.sets);
  const items: SearchItem[] = [];
  const cards = Object.values(catalog.cards).sort((a, b) => collator.compare(displayName(a), displayName(b)) || cmp(a.cardKey, b.cardKey));
  for (const card of cards) {
    const printings = card.printingIds
      .map((id) => catalog.printings[id])
      .filter((p): p is Printing => !!p)
      .sort(order);
    for (const p of printings) items.push({ id: p.printingId, card, printings: [p] });
  }
  return items;
}

// ---------------------------------------------------------------- query defaults

export const UNKNOWN = '_unknown';
export const NO_DOMAIN = '_none';
export const SEVEN_PLUS = '7plus';

export function emptyFilters(): CardFilters {
  return {
    includeRulesText: false,
    domain: { values: [], mode: 'any' },
    cat: [],
    type: [],
    rarity: [],
    energy: [],
    power: [],
    might: [],
    set: [],
    kw: { values: [], mode: 'any' },
    champ: [],
    sig: [],
    preview: [],
    variant: [],
    artist: [],
    tag: [],
    ban: 'all',
    owned: 'all',
  };
}

/** Selected values of a multi-select group. */
export function groupValues(f: CardFilters, id: MultiGroupId): readonly string[] {
  if (id === 'domain') return f.domain.values;
  if (id === 'kw') return f.kw.values;
  return f[id];
}

export function withGroupValues(f: CardFilters, id: MultiGroupId, values: readonly string[]): CardFilters {
  if (id === 'domain') return { ...f, domain: { ...f.domain, values } };
  if (id === 'kw') return { ...f, kw: { ...f.kw, values } };
  return { ...f, [id]: values };
}

/** Toggles one value of a multi-select group. */
export function toggleValue(f: CardFilters, id: MultiGroupId, value: string): CardFilters {
  const cur = groupValues(f, id);
  return withGroupValues(f, id, cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value]);
}

/** SEARCH-021: Fits mode doesn't offer No domain, so switching to it drops that value. */
export function setDomainMode(f: CardFilters, mode: 'any' | 'fits'): CardFilters {
  const values = mode === 'fits' ? f.domain.values.filter((v) => v !== NO_DOMAIN) : f.domain.values;
  return { ...f, domain: { values, mode } };
}

/** True when any filter or mode differs from the defaults (the name text is not a filter here). */
export function hasFilters(f: CardFilters): boolean {
  return filterChips(f, null).length > 0 || f.domain.mode !== 'any' || f.kw.mode !== 'any';
}

/**
 * SEARCH-052 (c) (v0.5.2, H-1051): true when a filter with a value is on (a chip shows), which picks the no-match
 * state ("… match these filters." + Clear all). Include rules text and a Fits / All mode with no value selected are
 * not filters here, so text with only those shows the text message with Clear search.
 */
export function hasNoMatchFilters(f: CardFilters): boolean {
  return filterChips(f, null).some((c) => c.group !== 'rules');
}

// ---------------------------------------------------------------- values per item

const CATEGORY_ORDER: readonly CardCategory[] = [
  'legend', 'champion', 'unit', 'spell', 'gear', 'rune', 'battlefield', 'token',
];
const CATEGORY_LABEL: Readonly<Record<string, string>> = {
  legend: 'Legend',
  champion: 'Champion',
  unit: 'Unit',
  spell: 'Spell',
  gear: 'Gear',
  rune: 'Rune',
  battlefield: 'Battlefield',
  token: 'Token',
};
const VARIANT_ORDER: readonly VariantKind[] = [
  'base', 'alt-art', 'overnumbered', 'special-alt', 'ultimate', 'showcase', 'signature', 'promo',
];
/**
 * CARD-058 (d, 0.6.3, H-996): groups whose values are snapshot slugs. Their option labels and chips show
 * `slugDisplayName` ("epic" -> "Epic", "alt-art" -> "Alt Art"); values and URLs keep the slug,
 * and URL values match case-insensitively (`?rarity=Epic` = `epic`, d4). Keywords and artists are not slugs here.
 */
const SLUG_GROUPS: ReadonlySet<FilterGroupId> = new Set(['domain', 'cat', 'type', 'rarity', 'variant']);
const slugLabel = (id: FilterGroupId, v: string): string =>
  id === 'cat' ? (CATEGORY_LABEL[v] ?? slugDisplayName(v)) : SLUG_GROUPS.has(id) ? slugDisplayName(v) : v;
const TRI_LABEL: Readonly<Record<string, string>> = { yes: 'Yes', no: 'No', [UNKNOWN]: 'Unknown' };

const tri = (v: boolean | null): string => (v === null ? UNKNOWN : v ? 'yes' : 'no');
const stat = (v: number | null): string => (v === null ? UNKNOWN : v >= 7 ? SEVEN_PLUS : String(v));

/** The values an item has for a multi-select group (deduplicated by the caller). */
function itemValues(item: SearchItem, id: MultiGroupId): readonly string[] {
  const c = item.card;
  switch (id) {
    case 'domain':
      return c.domains === null ? [UNKNOWN] : c.domains.length === 0 ? [NO_DOMAIN] : c.domains;
    case 'cat': {
      if (c.category === 'unknown') return [UNKNOWN];
      // SEARCH-023: Champion also matches a Champion Unit, so such a unit is both Unit and Champion.
      return c.isChampionUnit === true && c.category !== 'champion' ? [c.category, 'champion'] : [c.category];
    }
    case 'type':
      return c.type ? [c.type] : [UNKNOWN];
    case 'energy':
      return [stat(c.stats.energy)];
    case 'power':
      return [stat(c.stats.power)];
    case 'might':
      return [stat(c.stats.might)];
    case 'kw':
      return c.keywords;
    case 'champ':
      return [tri(c.isChampionUnit)];
    case 'sig':
      return [tri(c.isSignature)];
    case 'preview':
      return [tri(c.isPreview)];
    // Printing-level (SEARCH-002): any printing of a card; an entry's own printing; none = Unknown.
    case 'rarity':
      return printingValues(item, (p) => p.rarity ?? UNKNOWN);
    case 'set':
      return printingValues(item, (p) => p.setCode || UNKNOWN);
    case 'variant':
      return printingValues(item, (p) => (p.variant.kind === 'unknown' ? UNKNOWN : p.variant.kind));
    case 'artist':
      return printingValues(item, (p) => p.art.artist ?? UNKNOWN);
    case 'tag':
      return []; // read through `tagValues` (needs the input)
  }
}

/**
 * SEARCH-036 (d), (e): the ids of the user's tags an item carries. Collection: the entry's own target
 * (`p:<printingId>` or `u:<cardKey>`); deck editor: any owned target of the card. Ids not among `tags.tags` are ignored.
 */
function tagValuesFor(input: CardSearchInput): ((item: SearchItem) => readonly string[]) | null {
  const stored = input.tags;
  if (!stored || stored.tags.length === 0) return null;
  const known = new Set(stored.tags.map((t) => t.id));
  const owned = input.ownedTargets;
  const targets =
    input.host === 'collection'
      ? (i: SearchItem): readonly string[] => i.tagTargets ?? [i.id]
      : owned
        ? (i: SearchItem) => owned(i.card.cardKey)
        : null;
  if (!targets) return null;
  return (item) => {
    const out = new Set<string>();
    for (const t of targets(item)) for (const id of stored.assignments[t] ?? []) if (known.has(id)) out.add(id);
    return [...out];
  };
}

/** SEARCH-036 (a), (b), (g): options = tags some result carries, sorted by tag key; hidden when none. */
function tagGroup(input: CardSearchInput): FilterGroup | null {
  const read = tagValuesFor(input);
  if (!read) return null;
  const counts = new Map<string, number>();
  for (const item of input.items) for (const v of read(item)) counts.set(v, (counts.get(v) ?? 0) + 1);
  if (counts.size === 0) return null;
  const options = input
    .tags!.tags.filter((t) => counts.has(t.id))
    .sort((a, b) => cmp(a.key, b.key) || cmp(a.label, b.label) || cmp(a.id, b.id))
    .map((t): FilterOption => ({ value: t.id, label: t.label, count: counts.get(t.id)! }));
  return { id: 'tag', label: GROUP_LABEL.tag, kind: 'multi', more: true, options };
}

function printingValues(item: SearchItem, read: (p: Printing) => string): readonly string[] {
  return item.printings.length === 0 ? [UNKNOWN] : item.printings.map(read);
}

const STAT_GROUPS: ReadonlySet<FilterGroupId> = new Set(['energy', 'power', 'might']);

// ---------------------------------------------------------------- groups (SEARCH-004, SEARCH-041…043)

/** The groups with data for this host, in display order, with their options and counts. */
export function buildGroups(input: CardSearchInput): FilterGroup[] {
  const out: FilterGroup[] = [];
  for (const id of HOST_GROUPS[input.host]) {
    const g = id === 'ban' || id === 'owned' ? choiceGroup(input, id) : id === 'tag' ? tagGroup(input) : multiGroup(input, id);
    if (g) out.push(g);
  }
  return out;
}

function choiceGroup(input: CardSearchInput, id: ChoiceGroupId): FilterGroup | null {
  if (id === 'ban') {
    const ban = input.banStatus;
    if (!ban) return null;
    const banned = input.items.filter((i) => ban(i.card.cardKey) === 'banned').length;
    return {
      id,
      label: GROUP_LABEL.ban,
      kind: 'choice',
      more: true,
      options: [
        { value: 'all', label: 'All', count: input.items.length },
        { value: 'hide', label: 'Hide banned', count: input.items.length - banned },
        { value: 'only', label: 'Banned only', count: banned },
      ],
    };
  }
  const qty = input.ownedQuantity;
  if (!qty) return null;
  const owned = input.items.filter((i) => qty(i.card.cardKey, i.id) >= 1).length;
  return {
    id,
    label: GROUP_LABEL.owned,
    kind: 'choice',
    more: true,
    options: [
      { value: 'all', label: 'All', count: input.items.length },
      { value: 'owned', label: 'Owned', count: owned },
      { value: 'not-owned', label: 'Not owned', count: input.items.length - owned },
    ],
  };
}

function multiGroup(input: CardSearchInput, id: MultiGroupId): FilterGroup | null {
  const counts = new Map<string, number>();
  let known = false;
  let max = -1;
  for (const item of input.items) {
    const seen = new Set(itemValues(item, id));
    for (const v of seen) {
      counts.set(v, (counts.get(v) ?? 0) + 1);
      if (v !== UNKNOWN && v !== NO_DOMAIN) known = true;
    }
    if (STAT_GROUPS.has(id)) {
      const n = id === 'energy' ? item.card.stats.energy : id === 'power' ? item.card.stats.power : item.card.stats.might;
      if (n !== null && n > max) max = n;
    }
  }
  if (!known) return null; // SEARCH-004
  const unknown = counts.get(UNKNOWN) ?? 0;
  const opt = (value: string, label: string): FilterOption => ({ value, label, count: counts.get(value) ?? 0 });
  let options: FilterOption[];
  if (STAT_GROUPS.has(id)) {
    // SEARCH-026: 0 to 6 and 7+ when a value ≥ 7 exists, otherwise 0 to the largest value present.
    const top = Math.min(max, 6);
    options = Array.from({ length: top + 1 }, (_, n) => opt(String(n), String(n)));
    if (max >= 7) options.push(opt(SEVEN_PLUS, '7+'));
  } else if (id === 'cat') {
    options = CATEGORY_ORDER.filter((c) => counts.has(c)).map((c) => opt(c, CATEGORY_LABEL[c]));
  } else if (id === 'variant') {
    options = VARIANT_ORDER.filter((v) => counts.has(v)).map((v) => opt(v, slugDisplayName(v))); // CARD-058 (d2): "Alt Art"
  } else if (id === 'champ' || id === 'sig' || id === 'preview') {
    options = ['yes', 'no'].filter((v) => counts.has(v)).map((v) => opt(v, TRI_LABEL[v]));
  } else if (id === 'set') {
    const order = new Map(input.sets.map((s) => [s.code, s]));
    // SEARCH-027 (v0.8.3): the special sets after every Riot set, in their own order (CARD-093).
    const special = specialSets(input.items);
    const rank = (code: string) => special.get(code)?.rank ?? -1;
    options = [...counts.keys()]
      .filter((v) => v !== UNKNOWN)
      .sort((a, b) => rank(a) - rank(b) || (order.get(b)?.setOrder ?? -1) - (order.get(a)?.setOrder ?? -1) || cmp(a, b))
      .map((code) => opt(code, setLabel(code, order.get(code)?.name ?? special.get(code)?.name)));
  } else {
    options = [...counts.keys()]
      .filter((v) => v !== UNKNOWN && v !== NO_DOMAIN)
      .sort(alpha)
      .map((v) => opt(v, slugLabel(id, v))); // CARD-058 (a), (d): "Fury", "Epic"; the value stays the slug
    if (id === 'domain' && counts.has(NO_DOMAIN)) options.push(opt(NO_DOMAIN, 'No domain'));
  }
  // SEARCH-041: last, only when present; never in Energy, Power and Might (v0.4.12, H-974), so a card with no value
  // for the field matches no pick there (SEARCH-005) and an old `_unknown` URL value is dropped (SEARCH-070).
  if (unknown > 0 && !STAT_GROUPS.has(id)) options.push(opt(UNKNOWN, 'Unknown'));
  const main = MAIN.has(id) || (HOST_MAIN[input.host]?.has(id) ?? false);
  return { id, label: GROUP_LABEL[id], kind: STAT_GROUPS.has(id) ? 'stat' : 'multi', more: !main, options };
}

/** The special sets (CARD-093) the items' printings are in, by code; a Riot set is never one. */
function specialSets(items: readonly SearchItem[]): Map<string, { name: string; rank: number }> {
  const out = new Map<string, { name: string; rank: number }>();
  for (const i of items)
    for (const p of i.numberPrintings ? [...i.printings, ...i.numberPrintings] : i.printings)
      if (p.setName !== undefined && p.setRank !== undefined) out.set(p.setCode, { name: p.setName, rank: p.setRank });
  return out;
}

/** "Origins (OGN)"; the code alone when the set has no other name. */
function setLabel(code: string, name: string | undefined): string {
  return name && name !== code ? `${name} (${code})` : code;
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const alpha = (a: string, b: string) => collator.compare(a, b) || cmp(a, b);
const cmp = (a: string, b: string): number => (a === b ? 0 : a < b ? -1 : 1);

/** Options a group offers in the current mode (Fits mode drops No domain, SEARCH-021). */
export function shownOptions(group: FilterGroup, f: CardFilters): readonly FilterOption[] {
  return group.id === 'domain' && f.domain.mode === 'fits'
    ? group.options.filter((o) => o.value !== NO_DOMAIN)
    : group.options;
}

// ---------------------------------------------------------------- matching (SEARCH-005, SEARCH-010, 011, 040)

/** `nameKey` of each `friendlyName` seen, so a search pass normalizes each one once. */
const friendlyKeys = new Map<string, string>();
function friendlyKey(friendlyName: string): string {
  let k = friendlyKeys.get(friendlyName);
  if (k === undefined) {
    k = nameKey(friendlyName);
    friendlyKeys.set(friendlyName, k);
  }
  return k;
}

/**
 * CARD-038 name match on a `cardKey`: every token of `nameKey(q)` is a substring, or every token of `looseKey(q)` (a
 * leading "a" / "the" dropped). H-1412: a card with a `friendlyName` (a Legend's "<champion>, <name>") also matches
 * on `nameKey(friendlyName)` the same way, so `evelynn agony` and `agony` both find `Evelynn, Agony's Embrace`. Null
 * for an empty query (no filter).
 */
export function nameMatcher(query: string): ((cardKey: string, friendlyName?: string | null) => boolean) | null {
  const strict = nameKey(query).split(' ').filter(Boolean);
  if (strict.length === 0) return null;
  const loose = looseKey(query).split(' ').filter(Boolean);
  const on = (key: string) => strict.every((t) => key.includes(t)) || loose.every((t) => key.includes(t));
  return (key, friendlyName) => on(key) || (!!friendlyName && on(friendlyKey(friendlyName)));
}

const textKeys = new WeakMap<PlayableCard, string>();
function textKey(card: PlayableCard): string {
  let k = textKeys.get(card);
  if (k === undefined) {
    k = nameKey(`${card.text ?? ''} ${card.effect ?? ''}`);
    textKeys.set(card, k);
  }
  return k;
}

/**
 * The text part of a query: the name (CARD-038), or with "Include rules text" also the rules text (SEARCH-011), or (a
 * number query, SEARCH-015) a printing of the item with that set and number, or (SEARCH-016) one of the card's Riot
 * tags as a whole tag. A union: any one is a match.
 */
function textMatcher(text: string, rules: boolean, setCodes: readonly string[]): ((item: SearchItem) => boolean) | null {
  const name = nameMatcher(text);
  if (!name) return null;
  const num = parseCardNumber(text, setCodes);
  const tag = tagMatcher(text);
  const byNumber = (i: SearchItem): boolean =>
    num !== null && (i.numberPrintings ?? i.printings).some((p) => printingMatchesNumber(p, num));
  const byTag = (i: SearchItem): boolean => tag !== null && tag(i.card);
  const byName = (i: SearchItem): boolean => name(i.card.cardKey, i.card.friendlyName);
  if (!rules) return (i) => byName(i) || byNumber(i) || byTag(i);
  const tokens = nameKey(text).split(' ').filter(Boolean);
  return (i) => byName(i) || byNumber(i) || byTag(i) || tokens.every((t) => textKey(i.card).includes(t));
}

/** Ids of the items that match, in base-set order. Groups not in `groups` are ignored (SEARCH-004, SEARCH-063). */
export function matchItems(input: CardSearchInput, groups: readonly FilterGroup[], q: CardSearchQuery): string[] {
  const tests: ((item: SearchItem) => boolean)[] = [];
  // SEARCH-015 (b) (v0.8.3): the special sets' codes are set codes too. None among the items: no such number to find.
  const text = textMatcher(q.text, q.includeRulesText, q.text ? [...input.sets.map((x) => x.code), ...specialSets(input.items).keys()] : []);
  if (text) tests.push(text);
  for (const g of groups) {
    if (g.id === 'ban') {
      const ban = input.banStatus;
      if (!ban || q.ban === 'all') continue;
      // SEARCH-033: Banned only = banned today; Hide banned keeps not banned, upcoming and unknown.
      tests.push(q.ban === 'only' ? (i) => ban(i.card.cardKey) === 'banned' : (i) => ban(i.card.cardKey) !== 'banned');
      continue;
    }
    if (g.id === 'owned') {
      const qty = input.ownedQuantity;
      if (!qty || q.owned === 'all') continue;
      tests.push(q.owned === 'owned' ? (i) => qty(i.card.cardKey, i.id) >= 1 : (i) => qty(i.card.cardKey, i.id) < 1);
      continue;
    }
    const valid = new Set(shownOptions(g, q).map((o) => o.value));
    const selected = groupValues(q, g.id).filter((v) => valid.has(v));
    if (selected.length === 0) continue;
    const id = g.id;
    if (id === 'domain' && q.domain.mode === 'fits') {
      tests.push(fitsTest(selected));
    } else if (id === 'kw' && q.kw.mode === 'all') {
      tests.push((i) => selected.every((v) => i.card.keywords.includes(v)));
    } else if (id === 'tag') {
      // SEARCH-036 (c): OR within the group.
      const read = tagValuesFor(input);
      const set = new Set(selected);
      tests.push((i) => !!read && read(i).some((v) => set.has(v)));
    } else {
      const set = new Set(selected);
      tests.push((i) => itemValues(i, id).some((v) => set.has(v)));
    }
  }
  const out: string[] = [];
  for (const item of input.items) if (tests.every((t) => t(item))) out.push(item.id);
  return out;
}

/**
 * SEARCH-021 Fits these domains (Domain Identity, Core 103.2.b): no domain always fits, one domain fits when selected,
 * several fit only when all are selected; Unknown never fits and matches only the Unknown option (SEARCH-005).
 */
function fitsTest(selected: readonly string[]): (item: SearchItem) => boolean {
  const identity = new Set(selected.filter((v) => v !== UNKNOWN && v !== NO_DOMAIN));
  const unknown = selected.includes(UNKNOWN);
  return (i) => {
    const d = i.card.domains;
    if (d === null) return unknown;
    if (identity.size === 0) return false;
    return d.every((x) => identity.has(x));
  };
}

/** SEARCH-006 `searchCards(input, query)`: groups with data and the matching ids. */
export function searchCards(input: CardSearchInput, q: CardSearchQuery): CardSearchResult {
  const groups = buildGroups(input);
  return { results: matchItems(input, groups, q), total: input.items.length, groups };
}

// ---------------------------------------------------------------- chips (SEARCH-050)

export interface FilterChip {
  /** Removal key for `removeChip`. */
  readonly key: string;
  readonly text: string;
  /** SEARCH-056: domain names whose colour swatches show before the text (a Fits chip lists each). */
  readonly swatches?: readonly string[];
  /** The group it belongs to (`rules` for the rules-text toggle). */
  readonly group: FilterGroupId | 'rules';
}

const UNKNOWN_CHIP: Readonly<Record<MultiGroupId, string>> = {
  domain: 'Unknown domain',
  cat: 'Unknown type',
  type: 'Unknown printed type',
  rarity: 'Unknown rarity',
  energy: 'Unknown energy',
  power: 'Unknown power',
  might: 'Unknown might',
  set: 'Unknown set',
  kw: 'Unknown keywords',
  champ: 'Champion Unit: unknown',
  sig: 'Signature: unknown',
  preview: 'Preview: unknown',
  variant: 'Variant: unknown',
  artist: 'Artist: unknown',
  tag: 'Tag: unknown',
};

const PREFIX: Partial<Readonly<Record<MultiGroupId, string>>> = {
  type: 'Printed type: ',
  champ: 'Champion Unit: ',
  sig: 'Signature: ',
  preview: 'Preview: ',
  variant: 'Variant: ',
  artist: 'Artist: ',
  tag: 'Tag: ', // SEARCH-036 (h): "Tag: Trade bait"
};

/**
 * Every active option as a chip, in group order ("Fury", "Fits: Fury, Calm", "Energy 2–4", "Rules text", ...).
 * `groups` gives labels and the order; with null, every set value is listed (for counting).
 */
export function filterChips(f: CardFilters, groups: readonly FilterGroup[] | null): FilterChip[] {
  const order: readonly FilterGroupId[] = groups ? groups.map((g) => g.id) : ALL_GROUPS;
  const label = (id: FilterGroupId, v: string) =>
    groups?.find((g) => g.id === id)?.options.find((o) => o.value === v)?.label ?? slugLabel(id, v);
  const chips: FilterChip[] = [];
  for (const id of order) {
    if (id === 'ban') {
      if (f.ban !== 'all') chips.push({ key: 'ban', text: f.ban === 'hide' ? 'Hide banned' : 'Banned only', group: id });
      continue;
    }
    if (id === 'owned') {
      if (f.owned !== 'all') chips.push({ key: 'owned', text: f.owned === 'owned' ? 'Owned' : 'Not owned', group: id });
      continue;
    }
    const values = groupValues(f, id);
    if (values.length === 0) continue;
    if (id === 'domain' && f.domain.mode === 'fits') {
      const known = values.filter((v) => v !== UNKNOWN && v !== NO_DOMAIN);
      if (known.length) chips.push({ key: 'domain:fits', text: `Fits: ${known.map(domainDisplayName).join(', ')}`, swatches: known, group: id });
      if (values.includes(UNKNOWN)) chips.push({ key: `domain=${UNKNOWN}`, text: UNKNOWN_CHIP.domain, group: id });
      continue;
    }
    if (id === 'kw' && f.kw.mode === 'all' && values.length > 1) {
      chips.push({ key: 'kw:all', text: `All of: ${values.join(', ')}`, group: id });
      continue;
    }
    if (STAT_GROUPS.has(id)) {
      chips.push(...statChips(id, values));
      continue;
    }
    // In the options' order when the groups are known.
    const opts = groups?.find((g) => g.id === id)?.options.map((o) => o.value);
    const sorted = opts ? [...values].sort((a, b) => idx(opts, a) - idx(opts, b)) : values;
    const flag = id === 'champ' || id === 'sig' || id === 'preview';
    for (const v of sorted) {
      let text: string;
      if (v === UNKNOWN) text = UNKNOWN_CHIP[id];
      else if (id === 'domain' && v === NO_DOMAIN) text = 'No domain';
      else text = `${PREFIX[id] ?? ''}${flag ? v : label(id, v)}`; // "Champion Unit: yes", "Variant: Showcase"
      const swatches = id === 'domain' && v !== UNKNOWN && v !== NO_DOMAIN ? [v] : undefined;
      chips.push({ key: `${id}=${v}`, text, ...(swatches && { swatches }), group: id });
    }
  }
  if (f.includeRulesText) chips.push({ key: 'rules', text: 'Rules text', group: 'rules' });
  return chips;
}

const idx = (list: readonly string[], v: string) => {
  const i = list.indexOf(v);
  return i === -1 ? Number.MAX_SAFE_INTEGER : i;
};

/** SEARCH-026: a contiguous run of numbers is one chip ("Energy 2–4"); 7+ is its own (no Unknown, v0.4.12). */
function statChips(id: MultiGroupId, values: readonly string[]): FilterChip[] {
  const name = GROUP_LABEL[id];
  const nums = values
    .filter((v) => /^\d+$/.test(v))
    .map(Number)
    .sort((a, b) => a - b);
  const chips: FilterChip[] = [];
  for (let i = 0; i < nums.length; ) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    const run = nums.slice(i, j + 1);
    chips.push({
      key: `${id}=${run.join('|')}`,
      text: run.length === 1 ? `${name} ${run[0]}` : `${name} ${run[0]}–${run[run.length - 1]}`,
      group: id,
    });
    i = j + 1;
  }
  if (values.includes(SEVEN_PLUS)) chips.push({ key: `${id}=${SEVEN_PLUS}`, text: `${name} 7+`, group: id });
  return chips;
}

/** Removes what one chip stands for ("Remove filter: <chip text>"). */
export function removeChip(f: CardFilters, key: string): CardFilters {
  if (key === 'rules') return { ...f, includeRulesText: false };
  if (key === 'ban') return { ...f, ban: 'all' };
  if (key === 'owned') return { ...f, owned: 'all' };
  if (key === 'domain:fits') {
    const values = f.domain.values.filter((v) => v === UNKNOWN);
    return { ...f, domain: { values, mode: 'any' } };
  }
  if (key === 'kw:all') return { ...f, kw: { values: [], mode: 'any' } };
  const eq = key.indexOf('=');
  if (eq === -1) return f;
  const id = key.slice(0, eq) as MultiGroupId;
  const drop = new Set(key.slice(eq + 1).split('|'));
  return withGroupValues(f, id, groupValues(f, id).filter((v) => !drop.has(v)));
}

/** Number of selected values a group button shows ("Domain · 2"); Cost counts both rows. */
export function activeCount(f: CardFilters, ids: readonly FilterGroupId[]): number {
  let n = 0;
  for (const id of ids) {
    if (id === 'ban') n += f.ban === 'all' ? 0 : 1;
    else if (id === 'owned') n += f.owned === 'all' ? 0 : 1;
    else n += groupValues(f, id).length;
  }
  return n;
}

// ---------------------------------------------------------------- URL keys (SEARCH-070, SEARCH-063, SEARCH-043)

/**
 * A value token as `get` returns it: each token is encodeURIComponent'd (a comma inside a value is `%2C`) and tokens are
 * joined by a bare comma, so a value that contains a comma survives the URL and the remembered view state (H-744).
 */
function decodeToken(t: string): string {
  try {
    return decodeURIComponent(t);
  } catch {
    return t; // a stray "%" in a hand-written link is kept as typed
  }
}

/**
 * The query-string text of a filter value from `filterParams`: one more round of encoding (so `%2C` reaches `get` intact)
 * with the separating commas kept readable (`domain=Fury,Calm`, SEARCH-070).
 */
export function urlValue(v: string): string {
  return encodeURIComponent(v).replace(/%2C/gi, ',');
}

/** SEARCH-070 key order (defaults omitted; multi-values comma-separated). */
const MULTI_KEYS: readonly MultiGroupId[] = [
  'domain', 'cat', 'type', 'rarity', 'might', 'energy', 'power', 'set', 'kw',
  'champ', 'sig', 'preview', 'variant', 'artist', 'tag',
];

/**
 * SEARCH-017 (v0.4.20, H-1020; RJ 2026-12-09: "No filters needed to select. Only by searching for it."): the retired
 * Champion tag and Card tags keys. An old link's `ctag=` / `ctags=` is still recognised as a filter key, so it counts as
 * "the URL holds filters" and is cleared from the address bar, but it is never applied and never counted for COLL-062's
 * notice: ignored silently (*default, proposed*, Open question 14 (a)).
 */
const RETIRED_PARAM_KEYS: readonly string[] = ['ctag', 'ctags', 'tagMode']; // `tagMode`: SEARCH-036 (i), SEARCH-070

/** Every query key the search reads (`cost` is read as the Energy row, see `parseFilterParams`; retired keys above). */
export const FILTER_PARAM_KEYS: readonly string[] = [
  'domain', 'domainMode', 'cat', 'type', 'rarity', 'cost', 'might', 'energy', 'power', 'set', 'kw', 'kwMode',
  'champ', 'sig', 'preview', 'variant', 'artist', 'tag', 'ban', 'owned', 'rules', ...RETIRED_PARAM_KEYS,
];

/**
 * The filter part of the URL as `[key, raw value]` pairs in SEARCH-070 order, values URI-encoded and joined by ",".
 * Defaults are omitted, so no filters = no pairs.
 */
export function filterParams(f: CardFilters): [string, string][] {
  const out: [string, string][] = [];
  const add = (key: string, values: readonly string[]) => {
    if (values.length) out.push([key, values.map(encodeURIComponent).join(',')]);
  };
  for (const id of MULTI_KEYS) {
    add(id, groupValues(f, id));
    if (id === 'domain' && f.domain.mode === 'fits') out.push(['domainMode', 'fits']);
    if (id === 'kw' && f.kw.mode === 'all') out.push(['kwMode', 'all']);
  }
  if (f.ban !== 'all') out.push(['ban', f.ban]);
  if (f.owned !== 'all') out.push(['owned', f.owned]);
  if (f.includeRulesText) out.push(['rules', '1']);
  return out;
}

export interface ParsedFilters {
  readonly filters: CardFilters;
  /** Values not in the data (or not understood): the COLL-062 notice counts them (SEARCH-043). */
  readonly dropped: number;
}

/**
 * Reads the filter keys (`get` returns the decoded value or null). A key of a group not in `groups` is ignored with no
 * notice (SEARCH-004, SEARCH-063); a value the group doesn't offer is dropped and counted (SEARCH-043, SEARCH-070).
 * `cost` (SEARCH-070 AC 13's key, from before Cost had two rows) is read as the Energy row (H-710, see H-742).
 */
export function parseFilterParams(get: (key: string) => string | null, groups: readonly FilterGroup[]): ParsedFilters {
  let f = emptyFilters();
  let dropped = 0;
  const byId = new Map(groups.map((g) => [g.id, g]));
  const split = (raw: string | null) => (raw === null || raw === '' ? [] : raw.split(',').map(decodeToken));

  // Modes first: Fits changes which domain options exist.
  const domainMode = get('domainMode');
  if (domainMode !== null && byId.has('domain')) {
    if (domainMode === 'fits') f = { ...f, domain: { ...f.domain, mode: 'fits' } };
    else if (domainMode !== 'any') dropped++;
  }
  const kwMode = get('kwMode');
  if (kwMode !== null && byId.has('kw')) {
    if (kwMode === 'all') f = { ...f, kw: { ...f.kw, mode: 'all' } };
    else if (kwMode !== 'any') dropped++;
  }
  for (const id of MULTI_KEYS) {
    const g = byId.get(id);
    const raw = id === 'energy' ? [...split(get('energy')), ...split(get('cost'))] : split(get(id));
    if (!g || raw.length === 0) continue;
    const valid = new Set(shownOptions(g, f).map((o) => o.value));
    const keep: string[] = [];
    // CARD-058 (a), (d4): slug values compare case-insensitively, so `?domain=Fury` picks `fury`, `?rarity=Epic` picks `epic`.
    const canon = (v: string) => (SLUG_GROUPS.has(id) && !valid.has(v) ? ([...valid].find((x) => sameSlug(x, v)) ?? v) : v);
    for (const v of raw.map(canon)) {
      if (valid.has(v) && !keep.includes(v)) keep.push(v);
      else if (!valid.has(v)) dropped++;
    }
    f = withGroupValues(f, id, keep);
  }
  const ban = get('ban');
  if (ban !== null && byId.has('ban')) {
    if (ban === 'hide' || ban === 'only') f = { ...f, ban };
    else if (ban !== 'all') dropped++;
  }
  const owned = get('owned');
  if (owned !== null && byId.has('owned')) {
    if (owned === 'owned' || owned === 'not-owned') f = { ...f, owned };
    else if (owned !== 'all') dropped++;
  }
  const rules = get('rules');
  if (rules !== null) {
    if (rules === '1') f = { ...f, includeRulesText: true };
    else if (rules !== '0') dropped++;
  }
  return { filters: f, dropped };
}

/** The filter keys as `get` would return them (tokens encoded, comma-joined), as kept in the view state (SEARCH-071). */
export function filterRecord(f: CardFilters): Record<string, string> {
  return Object.fromEntries(filterParams(f));
}

/** Re-checks a query against new groups (after an import, SEARCH-043): what is no longer offered is dropped. */
export function pruneFilters(f: CardFilters, groups: readonly FilterGroup[]): ParsedFilters {
  const rec = filterRecord(f);
  // Values of groups that are now hidden go silently, as a URL key of a hidden group would (SEARCH-063).
  return parseFilterParams((k) => rec[k] ?? null, groups);
}

// ---------------------------------------------------------------- text

const fmt = (v: number) => v.toLocaleString('en-US');

/** SEARCH-051 count line for card-level hosts: "Showing 42 of 1,180 cards", or "1,180 cards" with no query. */
export function cardCountLine(shown: number, total: number, active: boolean): string {
  const noun = total === 1 ? 'card' : 'cards';
  return active ? `Showing ${fmt(shown)} of ${fmt(total)} ${noun}` : `${fmt(total)} ${noun}`;
}

/** SEARCH-053 phone sheet button: "Show 12 cards", "Show 1 card", or "No cards match" at 0. */
export function showButtonText(n: number): string {
  return n === 0 ? 'No cards match' : `Show ${fmt(n)} ${n === 1 ? 'card' : 'cards'}`;
}

/** SEARCH-052 no-match line with at least one filter. */
export const NO_MATCH_FILTERS = 'No cards match these filters.';
