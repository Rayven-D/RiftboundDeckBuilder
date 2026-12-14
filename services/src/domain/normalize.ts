// SPEC-001 0.5: map one live Riot API response (riftbound-content-v1, [[Riot Content API Live Shape]] L1-L22)
// to a deterministic CardSnapshot plus an IngestionReport.
import { categoryOf, isKnownType } from './category.ts';
import { collectorKey } from './collector.ts';
import { compareCodePoint, compareNumber } from './compare.ts';
import { IngestionError } from './errors.ts';
import { legendChampionNames, legendLongName } from './legend-names.ts';
import { nameKey } from './name-key.ts';
import { makePrintingComparator } from './printing-sort.ts';
import {
  SCHEMA_VERSION,
  type CardSet,
  type CardSnapshot,
  type IngestionReport,
  type PlayableCard,
  type Printing,
  type RiotRegion,
  type VariantKind,
  type VariantRulesFile,
} from './types.ts';
import { detectVariant } from './variant-rules.ts';

export interface NormalizeOptions {
  region: RiotRegion;
  fetchedAt: string;
  variantRules: VariantRulesFile;
  previous: CardSnapshot | null;
  /** RIOT_MEDIA_BASE_URL (CARD-055); null or '' while the address is unknown → every `art.*Url` is null. */
  mediaBaseUrl?: string | null; // undefined = default for data.version
}

export interface NormalizeResult {
  snapshot: CardSnapshot;
  report: IngestionReport;
}

// Card fields this model maps (CARD-009, L3).
const MAPPED_CARD_FIELDS = new Set([
  'id',
  'setId',
  'name',
  'subtitle',
  'description',
  'cardTypeIds',
  'recordType',
  'flavorText',
  'altText',
  'tagIds',
  'stats',
  'media',
  'domainIds',
  'rarityId',
  'superTypeIds',
  'illustratorIds',
  'orientation',
  'publicCode',
  'newUntil',
  'effect',
]);
// Known from L3 and deliberately not mapped: kept in `extra` without a report entry (CARD-063).
const KNOWN_UNMAPPED_CARD_FIELDS = new Set([
  'colors',
  'collectorNumber',
  'availableInProductIds',
  'watcherText',
  'watcherEffectText',
]);
const MAPPED_STATS_FIELDS = new Set(['energy', 'might', 'mightBonus', 'cost', 'power']);
const MAPPED_SET_FIELDS = new Set(['id', 'name', 'longName', 'size', 'cards']);
const MAPPED_DATA_FIELDS = new Set(['game', 'version', 'lastUpdated', 'sets']);
const MAPPED_TOP_FIELDS = new Set(['data', 'metadata']);
const CARD_IMAGE = 'card_image_mockup'; // CARD-056
const ILLUSTRATION = 'illustration';

export const VARIANT_KINDS: readonly VariantKind[] = [
  'base',
  'alt-art',
  'overnumbered',
  'special-alt',
  'ultimate',
  'showcase',
  'signature',
  'promo',
  'unknown',
];

type Raw = Record<string, unknown>;

function isObject(v: unknown): v is Raw {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function strOrNull(v: unknown): string | null {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null;
}

function nonEmpty(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v : null;
}

function numOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function strList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

/** A trimmed pip string; '' → null (CARD-028). */
function pips(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t === '' ? null : t;
}

function sortedObject(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(obj).sort(compareCodePoint)) out[k] = obj[k];
  return out;
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set(values)].sort(compareCodePoint);
}

/** CARD-026 slug: NFD, accents removed, lower case, only a-z0-9. */
export function championSlug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/gu, '');
}

/** CARD-068 */
export function catalogVersionOf(lastUpdated: string): string {
  return `${SCHEMA_VERSION}+${lastUpdated}`;
}

/** CARD-055 (0.6.7): Riot's media host pinned to the payload's data.version (bare, no `v`). */
export function defaultMediaBaseUrl(dataVersion: string): string {
  return `https://map.rgpub.io/public/riftbound/${dataVersion}/`;
}

/** CARD-055: `<base>` + relative url, joined with exactly one '/'; null when the base or the url is missing. */
export function mediaUrl(base: string | null, relative: string | null): string | null {
  if (base === null || relative === null) return null;
  const b = base.trim().replace(/\/+$/u, '');
  const r = relative.trim().replace(/^\/+/u, '');
  if (b === '' || r === '') return null;
  return `${b}/${r}`;
}

/**
 * Gameplay values read from one printing (CARD-015); null = absent or unknown in that printing, so a non-null
 * value never loses to null. Empty `cardTypeIds` and `domainIds` are unknown (CARD-024, CARD-025).
 */
interface Gameplay {
  typeIds: string[] | null;
  superTypeIds: string[] | null;
  domains: string[] | null;
  tags: string[] | null;
  text: string | null;
  effect: string | null;
  flavorText: string | null;
  'stats.energy': number | null;
  'stats.might': number | null;
  'stats.mightBonus': number | null;
  'stats.cost': string | null;
  'stats.powerPips': string | null;
}
const GAMEPLAY_FIELDS = [
  'typeIds',
  'superTypeIds',
  'domains',
  'tags',
  'text',
  'effect',
  'flavorText',
  'stats.energy',
  'stats.might',
  'stats.mightBonus',
  'stats.cost',
  'stats.powerPips',
] as const satisfies readonly (keyof Gameplay)[];

interface Staged {
  printing: Printing;
  riotName: string;
  subtitle: string;
  setOrder: number;
  gameplay: Gameplay;
}

const DOMAIN_NAMES: ReadonlySet<string> = new Set(['fury', 'calm', 'mind', 'body', 'chaos', 'order', 'colorless']);

/** CARD-025: `colorless` dropped (`["colorless"]` → `[]`); nothing usable → null (unknown). */
function domainsOf(domainIds: readonly string[]): string[] | null {
  if (domainIds.length === 0) return null;
  return domainIds.filter((d) => d !== 'colorless');
}

const sameNames = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

/** CARD-025 (0.6.11): the domain names in `colors` when every value is one, else `domainIds`; order of `domainIds` kept when the names agree. */
function pickDomainIds(colors: readonly string[], domainIds: readonly string[]): string[] {
  const fromColors = colors.map((c) => c.trim().toLowerCase());
  if (fromColors.length === 0 || !fromColors.every((c) => DOMAIN_NAMES.has(c))) return [...domainIds];
  return sameNames(fromColors, domainIds) ? [...domainIds] : fromColors;
}

/** CARD-024 (0.6.11): the one known type word of `altText` ("Riftbound <Type>: <name>. ..."), else `cardTypeIds`. */
function pickTypeIds(altText: string | null, cardTypeIds: readonly string[]): string[] {
  const word = /^\s*Riftbound\s+([^:]+):/i.exec(altText ?? '')?.[1]?.trim().toLowerCase();
  return word !== undefined && isKnownType(word) ? [word] : [...cardTypeIds];
}

/** CARD-064: unwraps `data`; fails naming the missing field, so a flat (pre-0.5) response fails on `data.sets`. */
function unwrap(raw: unknown): { data: Raw; sets: unknown[]; lastUpdated: string; newProperties: Set<string> } {
  if (!isObject(raw)) throw new IngestionError(['response is not a JSON object']);
  const data = raw['data'];
  const newProperties = new Set<string>();
  for (const k of Object.keys(raw)) if (!MAPPED_TOP_FIELDS.has(k)) newProperties.add(k);
  if (!isObject(data)) {
    throw new IngestionError(['response.data is missing or not an object; data.sets is missing (CARD-009, CARD-064)']);
  }
  const sets = data['sets'];
  if (!Array.isArray(sets)) throw new IngestionError(['data.sets is missing or not an array (CARD-064)']);
  const lastUpdated = strOrNull(data['lastUpdated']);
  if (lastUpdated === null || lastUpdated.trim() === '') {
    throw new IngestionError(['data.lastUpdated is missing (needed for catalogVersion, CARD-068)']);
  }
  for (const k of Object.keys(data)) if (!MAPPED_DATA_FIELDS.has(k)) newProperties.add(`data.${k}`);
  return { data, sets, lastUpdated, newProperties };
}

export function normalizeContents(raw: unknown, opts: NormalizeOptions): NormalizeResult {
  const problems: string[] = [];
  const { data, sets: rawSets, lastUpdated, newProperties } = unwrap(raw);
  const apiVersion = strOrNull(data['version']) ?? 'unknown';
  // CARD-055 (0.6.7): unset = Riot's host pinned to data.version; null or '' = no image addresses.
  const mediaBaseUrl =
    opts.mediaBaseUrl === undefined
      ? apiVersion === 'unknown'
        ? null
        : defaultMediaBaseUrl(apiVersion)
      : opts.mediaBaseUrl?.trim()
        ? opts.mediaBaseUrl.trim()
        : null;

  // --- sets (CARD-020, CARD-021, CARD-071)
  const sets: CardSet[] = [];
  const setOrder = new Map<string, number>();
  const staged: Staged[] = [];
  const seenIds = new Set<string>();
  const publicCodeMismatches: string[] = [];
  const setIdMismatches: string[] = [];
  const unmappedTypes: IngestionReport['unmappedTypes'] = [];
  const sourceOverrides: IngestionReport['sourceOverrides'] = [];

  rawSets.forEach((rs: unknown, setIndex: number) => {
    if (!isObject(rs)) {
      problems.push(`data.sets[${setIndex}] is not an object`);
      return;
    }
    const code = strOrNull(rs['id'])?.trim().toUpperCase() ?? '';
    if (code === '') {
      problems.push(`data.sets[${setIndex}] has no id`);
      return;
    }
    if (setOrder.has(code)) {
      problems.push(`set code ${code} appears twice in data.sets`);
      return;
    }
    for (const k of Object.keys(rs)) if (!MAPPED_SET_FIELDS.has(k)) newProperties.add(`sets[].${k}`);
    setOrder.set(code, setIndex);
    const size = numOrNull(rs['size']);
    sets.push({
      code,
      name: nonEmpty(rs['longName']) ?? strOrNull(rs['name']) ?? code,
      size,
      setOrder: setIndex,
      releaseStatus: null, // CARD-008 BLOCKED: no source in the payload
      printingCount: 0,
    });

    const cards = Array.isArray(rs['cards']) ? rs['cards'] : [];
    cards.forEach((rc: unknown, cardIndex: number) => {
      const where = `data.sets[${setIndex}] (${code}).cards[${cardIndex}]`;
      if (!isObject(rc)) {
        problems.push(`${where} is not an object`);
        return;
      }
      const id = nonEmpty(rc['id']);
      const riotName = nonEmpty(rc['name']);
      const setId = nonEmpty(rc['setId']);
      const missing = [id === null && 'id', riotName === null && 'name', setId === null && 'setId'].filter(Boolean);
      if (id === null || riotName === null || setId === null) {
        problems.push(`${id === null ? where : `card id ${id}`} is missing required field(s): ${missing.join(', ')} (CARD-064)`);
        return;
      }
      if (seenIds.has(id)) {
        problems.push(`duplicate printingId ${id} (CARD-010)`);
        return;
      }
      seenIds.add(id);
      // CARD-011: collectorNumber = the id without its leading `<setCode>-`, verbatim.
      const prefix = `${code}-`;
      if (!id.toUpperCase().startsWith(prefix)) {
        problems.push(`card id ${id} does not start with ${prefix} (CARD-011)`);
        return;
      }
      const collectorNumber = id.slice(prefix.length);
      if (setId.trim().toUpperCase() !== code) setIdMismatches.push(id);
      const publicCode = strOrNull(rc['publicCode']);
      if (publicCode !== id) publicCodeMismatches.push(id);

      // CARD-063: unmapped fields go to `extra`; unknown ones are also reported as new.
      const extra: Record<string, unknown> = {};
      for (const k of Object.keys(rc)) {
        if (MAPPED_CARD_FIELDS.has(k)) continue;
        extra[k] = rc[k];
        if (!KNOWN_UNMAPPED_CARD_FIELDS.has(k)) newProperties.add(k);
      }
      const stats = isObject(rc['stats']) ? rc['stats'] : {};
      for (const k of Object.keys(stats)) {
        if (MAPPED_STATS_FIELDS.has(k)) continue;
        extra[`stats.${k}`] = stats[k];
        newProperties.add(`stats.${k}`);
      }
      // CARD-055: media by name; entries with other names stay in `extra.media`.
      const media = Array.isArray(rc['media']) ? rc['media'].filter(isObject) : [];
      const mediaNamed = (name: string): string | null => strOrNull(media.find((m) => m['name'] === name)?.['url']);
      const otherMedia = media.filter((m) => m['name'] !== CARD_IMAGE && m['name'] !== ILLUSTRATION);
      if (otherMedia.length > 0) extra['media'] = otherMedia;
      const cardImage = mediaNamed(CARD_IMAGE);
      const illustration = mediaNamed(ILLUSTRATION);
      const imageUrl = mediaUrl(mediaBaseUrl, cardImage); // CARD-056: the full card face is the shown image

      const collector = collectorKey(collectorNumber);
      const riotTypeIds = strList(rc['cardTypeIds']);
      const typeIds = pickTypeIds(nonEmpty(rc['altText']), riotTypeIds);
      const riotDomainIds = Array.isArray(rc['domainIds']) ? strList(rc['domainIds']) : null;
      const domainIds = riotDomainIds === null ? null : pickDomainIds(strList(rc['colors']), riotDomainIds);
      // CARD-065: every value taken from altText / colors instead of Riot's own list; a different order alone is none.
      if (!sameNames(typeIds, riotTypeIds)) {
        sourceOverrides.push({ printingId: id, field: 'cardTypeIds', riot: riotTypeIds, used: typeIds });
      }
      if (riotDomainIds !== null && domainIds !== null && !sameNames(domainIds, riotDomainIds)) {
        sourceOverrides.push({ printingId: id, field: 'domainIds', riot: riotDomainIds, used: domainIds });
      }
      const superTypeIds = strList(rc['superTypeIds']);
      if (categoryOf(typeIds, superTypeIds) === 'unknown') unmappedTypes.push({ printingId: id, typeIds });

      const printing: Printing = {
        printingId: id,
        cardKey: '', // set once the card's canonical name is known (CARD-018)
        setCode: code,
        collectorNumber,
        collector,
        publicCode: publicCode ?? id,
        rarity: nonEmpty(rc['rarityId']),
        variant: detectVariant(rc, opts.variantRules, { collector, setSize: size }),
        recordTypes: strList(rc['recordType']),
        orientation: nonEmpty(rc['orientation']),
        newUntil: nonEmpty(rc['newUntil']),
        altText: nonEmpty(rc['altText']),
        illustratorIds: strList(rc['illustratorIds']),
        media: { cardImage, illustration },
        art: {
          thumbnailUrl: imageUrl,
          fullUrl: imageUrl,
          illustrationUrl: mediaUrl(mediaBaseUrl, illustration), // art only; stored, not shown (CARD-056)
          artist: null,
        },
        extra: sortedObject(extra),
      };
      staged.push({
        printing,
        riotName,
        subtitle: typeof rc['subtitle'] === 'string' ? rc['subtitle'] : '',
        setOrder: setIndex,
        gameplay: {
          typeIds: typeIds.length > 0 ? typeIds : null,
          superTypeIds: Array.isArray(rc['superTypeIds']) ? superTypeIds : null,
          domains: domainIds === null ? null : domainsOf(domainIds),
          tags: Array.isArray(rc['tagIds']) ? strList(rc['tagIds']) : null,
          text: typeof rc['description'] === 'string' ? rc['description'] : null,
          effect: typeof rc['effect'] === 'string' ? rc['effect'] : null,
          // CARD-015 0.6.6: Riot's "" (no flavour text) counts like null here, so it never wins and is no conflict.
          flavorText: nonEmpty(rc['flavorText']),
          'stats.energy': numOrNull(stats['energy']),
          'stats.might': numOrNull(stats['might']),
          'stats.mightBonus': numOrNull(stats['mightBonus']),
          'stats.cost': pips(stats['cost']),
          'stats.powerPips': pips(stats['power']),
        },
      });
    });
  });
  if (problems.length > 0) throw new IngestionError(sortedUnique(problems));

  const comparePrintings = makePrintingComparator(setOrder);

  // --- playable cards: one per identity pair (name, subtitle) (CARD-012, CARD-015, CARD-016)
  const byPair = new Map<string, Staged[]>();
  for (const s of staged) {
    const pair = `${s.riotName}\u0000${s.subtitle}`;
    const list = byPair.get(pair);
    if (list) list.push(s);
    else byPair.set(pair, [s]);
  }

  const fieldConflicts: IngestionReport['fieldConflicts'] = [];
  const pairByKey = new Map<string, string>();
  const built: { card: PlayableCard; group: Staged[] }[] = [];

  for (const [pair, group] of byPair) {
    group.sort((a, b) => comparePrintings(a.printing, b.printing));
    // Preference for gameplay fields: latest set first, then printingSortKey (CARD-015).
    const preferred = [...group].sort(
      (a, b) => compareNumber(b.setOrder, a.setOrder) || comparePrintings(a.printing, b.printing),
    );
    const chosen = {} as Record<keyof Gameplay, unknown>;
    const conflicted: { field: string; printingIds: string[] }[] = [];
    for (const field of GAMEPLAY_FIELDS) {
      const withValue = preferred.filter((s) => s.gameplay[field] !== null);
      chosen[field] = withValue[0]?.gameplay[field] ?? null;
      const distinct = new Set(withValue.map((s) => JSON.stringify(s.gameplay[field])));
      if (distinct.size > 1) {
        conflicted.push({ field, printingIds: sortedUnique(withValue.map((s) => s.printing.printingId)) });
      }
    }
    const first = group[0] as Staged;
    const typeIds = (chosen.typeIds as string[] | null) ?? [];
    const superTypeIds = (chosen.superTypeIds as string[] | null) ?? [];
    // CARD-026: null while the card's type is unknown (CARD-029).
    const isChampionUnit = typeIds.length === 0 ? null : superTypeIds.includes('champion') && typeIds.includes('unit');
    const subtitle = first.subtitle === '' ? null : first.subtitle;
    // CARD-018: champion units are "<name>, <subtitle>"; every other card keeps Riot's name.
    const name = isChampionUnit === true && subtitle !== null ? `${first.riotName}, ${subtitle}` : first.riotName;
    const cardKey = nameKey(name);
    if (cardKey === '') {
      problems.push(`card ${JSON.stringify(name)} (${first.printing.printingId}) has an empty name key`);
      continue;
    }
    const other = pairByKey.get(cardKey);
    if (other !== undefined) {
      const [n1, s1] = other.split('\u0000');
      problems.push(
        `name key collision (CARD-032): ${JSON.stringify(`${n1} / ${s1}`)} and ${JSON.stringify(`${first.riotName} / ${first.subtitle}`)} both give "${cardKey}"`,
      );
      continue;
    }
    pairByKey.set(cardKey, pair);
    for (const s of group) s.printing.cardKey = cardKey;
    for (const c of conflicted) fieldConflicts.push({ cardKey, ...c });

    const energy = chosen['stats.energy'] as number | null;
    const powerPips = chosen['stats.powerPips'] as string | null;
    const base = group.find((s) => s.printing.variant.kind === 'base');
    built.push({
      group,
      card: {
        cardKey,
        name,
        friendlyName: null, // H-1412: set below for Legends, once every champion tag is known
        riotName: first.riotName,
        subtitle,
        type: typeIds[0] ?? '',
        typeIds,
        superTypeIds,
        category: categoryOf(typeIds, superTypeIds),
        domains: chosen.domains as string[] | null,
        isChampionUnit,
        championTag: null, // CARD-026: set below, once every champion unit is known
        isSignature: superTypeIds.includes('signature'),
        isPreview: null, // CARD-006 BLOCKED
        stats: {
          energy,
          might: chosen['stats.might'] as number | null,
          mightBonus: chosen['stats.mightBonus'] as number | null,
          cost: chosen['stats.cost'] as string | null,
          powerPips,
          power: energy === null ? null : (powerPips ?? '').length, // CARD-028, default proposed
        },
        keywords: [], // no keywords field live (L4)
        tags: (chosen.tags as string[] | null) ?? [],
        text: (chosen.text as string | null) ?? '',
        effect: chosen.effect as string | null,
        flavorText: (chosen.flavorText as string | null) ?? '', // CARD-015 0.6.6: Riot's "", never null
        printingIds: group.map((s) => s.printing.printingId),
        defaultPrintingId: (base ?? first).printing.printingId,
      },
    });
  }
  if (problems.length > 0) throw new IngestionError(sortedUnique(problems));

  // --- championTag (CARD-026): the one tag whose slug is a champion unit's slugged Riot name.
  const championSlugs = new Set(built.filter((b) => b.card.isChampionUnit === true).map((b) => championSlug(b.card.riotName)));
  const championTagUnresolved: string[] = [];
  const championTagMismatches: string[] = [];
  /** The one champion tag among `tags`, or null when none or several match. */
  const championTagOf = (tags: readonly string[]): string | null => {
    const hits = tags.filter((t) => championSlugs.has(championSlug(t)));
    return hits.length === 1 ? (hits[0] as string) : null;
  };
  for (const { card, group } of built) {
    const eligible = card.category === 'legend' || card.isChampionUnit === true || card.isSignature === true;
    if (!eligible) continue;
    // 0.6.6: a property of the card, read from the tags of the printing CARD-015 keeps (`card.tags`).
    const tag = championTagOf(card.tags);
    if (tag === null) {
      championTagUnresolved.push(...card.printingIds);
      continue;
    }
    card.championTag = tag;
    // 0.6.6: reported per printing, from that printing's own tagIds: a tag other than the card's, or a champion unit
    // whose tag is not its own name (Karma tagged vi).
    for (const s of group) {
      const own: string = s.gameplay.tags === null ? tag : (championTagOf(s.gameplay.tags) ?? tag);
      const wrongName = card.isChampionUnit === true && championSlug(own) !== championSlug(card.riotName);
      if (own !== tag || wrongName) championTagMismatches.push(s.printing.printingId);
    }
  }

  // --- Legend friendlyName (H-1412): "<N>, <name>", N from the one function CARD-039's lookup also uses. name and
  // cardKey are unchanged. No N → friendlyName null, reported (legend-no-champion).
  const legendNoChampion: string[] = [];
  const champions = legendChampionNames(built.map((b) => b.card));
  const takenNameKeys = new Map(built.map((b) => [b.card.cardKey, b.card.name]));
  for (const { card } of built) {
    if (card.category !== 'legend') continue;
    const champion = champions.get(card.cardKey);
    if (champion === undefined) {
      legendNoChampion.push(card.cardKey);
      continue;
    }
    card.friendlyName = legendLongName(champion, card.name);
    // CARD-032: a Legend's friendly name must not give another card's name key.
    const longKey = nameKey(card.friendlyName);
    const other = takenNameKeys.get(longKey);
    if (other !== undefined) {
      problems.push(`name key collision (CARD-032): ${JSON.stringify(other)} and ${JSON.stringify(card.friendlyName)} both give "${longKey}"`);
      continue;
    }
    takenNameKeys.set(longKey, card.friendlyName);
  }
  if (problems.length > 0) throw new IngestionError(sortedUnique(problems));

  const cards = built.map((b) => b.card).sort((a, b) => compareCodePoint(a.cardKey, b.cardKey));
  const printings = staged.map((s) => s.printing).sort((a, b) => compareCodePoint(a.printingId, b.printingId));
  const countsBySet: Record<string, number> = {};
  for (const set of sets) set.printingCount = printings.filter((p) => p.setCode === set.code).length;
  sets.sort((a, b) => compareCodePoint(a.code, b.code));
  for (const set of sets) countsBySet[set.code] = set.printingCount;

  // --- collector collisions (CARD-036)
  const byCollector = new Map<string, Set<string>>();
  for (const p of printings) {
    const k = `${p.setCode}\u0000${p.collector.key}`;
    const keys = byCollector.get(k) ?? new Set<string>();
    keys.add(p.cardKey);
    byCollector.set(k, keys);
  }
  const collectorCollisions: IngestionReport['collectorCollisions'] = [];
  for (const [k, keys] of [...byCollector].sort(([a], [b]) => compareCodePoint(a, b))) {
    if (keys.size > 1) {
      const [setCode, collectorKeyValue] = k.split('\u0000') as [string, string];
      collectorCollisions.push({ setCode, collectorKey: collectorKeyValue, cardKeys: sortedUnique(keys) });
    }
  }

  // --- diff with previous snapshot (CARD-021, CARD-065, CARD-066, CARD-071)
  const prev = opts.previous;
  const prevSets = Array.isArray(prev?.sets) ? prev.sets : [];
  const prevPrintings = Array.isArray(prev?.printings) ? prev.printings : [];
  const prevSetCodes = new Set(prevSets.map((s) => s.code));
  const prevIds = new Set(prevPrintings.map((p) => p.printingId));
  const nowIds = new Set(printings.map((p) => p.printingId));
  const newSets = sets.filter((s) => !prevSetCodes.has(s.code)).map((s) => s.code);
  const setOrderChanged: string[] = [];
  if (prevSets.length > 0) {
    const common = sets.filter((s) => prevSetCodes.has(s.code)).map((s) => s.code);
    const rank = (order: (code: string) => number): Map<string, number> =>
      new Map([...common].sort((a, b) => compareNumber(order(a), order(b))).map((c, i) => [c, i]));
    const prevOrder = new Map(prevSets.map((s) => [s.code, s.setOrder]));
    const before = rank((c) => prevOrder.get(c) ?? 0);
    const after = rank((c) => setOrder.get(c) ?? 0);
    for (const c of common) if (before.get(c) !== after.get(c)) setOrderChanged.push(c);
  }

  const variantCounts = Object.fromEntries(VARIANT_KINDS.map((k) => [k, 0])) as Record<VariantKind, number>;
  for (const p of printings) variantCounts[p.variant.kind] += 1;

  const catalogVersion = catalogVersionOf(lastUpdated);
  const snapshot: CardSnapshot = {
    schemaVersion: SCHEMA_VERSION,
    catalogVersion,
    variantRulesVersion: opts.variantRules.version,
    source: {
      api: 'riftbound-content-v1',
      region: opts.region,
      locale: 'en',
      apiVersion,
      lastUpdated,
      mediaBaseUrl,
    },
    fetchedAt: opts.fetchedAt,
    sets,
    cards,
    printings,
  };

  const report: IngestionReport = {
    fetchedAt: opts.fetchedAt,
    catalogVersion,
    countsBySet,
    newSets,
    setOrderChanged: setOrderChanged.sort(compareCodePoint),
    addedPrintings: [...nowIds].filter((id) => !prevIds.has(id)).sort(compareCodePoint),
    removedPrintings: [...prevIds].filter((id) => !nowIds.has(id)).sort(compareCodePoint),
    newProperties: sortedUnique(newProperties),
    unmappedTypes: unmappedTypes.sort((a, b) => compareCodePoint(a.printingId, b.printingId)),
    sourceOverrides: sourceOverrides.sort(
      (a, b) => compareCodePoint(a.printingId, b.printingId) || compareCodePoint(a.field, b.field),
    ),
    fieldConflicts: fieldConflicts.sort(
      (a, b) => compareCodePoint(a.cardKey, b.cardKey) || compareCodePoint(a.field, b.field),
    ),
    collectorCollisions,
    publicCodeMismatches: publicCodeMismatches.sort(compareCodePoint),
    setIdMismatches: setIdMismatches.sort(compareCodePoint),
    championTagUnresolved: sortedUnique(championTagUnresolved),
    championTagMismatches: sortedUnique(championTagMismatches),
    legendNoChampion: legendNoChampion.sort(compareCodePoint),
    variantCounts,
    nullCounts: {
      domains: cards.filter((c) => c.domains === null).length,
      isChampionUnit: cards.filter((c) => c.isChampionUnit === null).length,
      championTag: cards.filter((c) => c.championTag === null).length,
      isSignature: cards.filter((c) => c.isSignature === null).length,
      isPreview: cards.filter((c) => c.isPreview === null).length,
      releaseStatus: sets.filter((s) => s.releaseStatus === null).length,
    },
  };
  return { snapshot, report };
}

/** Stable JSON text: fixed key order comes from construction; 2-space indent, trailing newline. */
export function toStableJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
