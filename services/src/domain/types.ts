// Card data shapes from SPEC-001 0.5 (brain/02-Specs/Card Data Model.md, "Data contract").
// Shapes only. Keep in sync with brain/05-Services/API Contracts.md and web/src/app/core/decks/types.ts.

export const SCHEMA_VERSION = '0.3' as const;

export type RiotRegion = 'AMERICAS' | 'ASIA' | 'EUROPE';

export interface CardSnapshot {
  schemaVersion: typeof SCHEMA_VERSION;
  catalogVersion: string; // `${schemaVersion}+${source.lastUpdated}` (CARD-068)
  variantRulesVersion: string; // version of data/variant-rules.json applied (CARD-041)
  source: {
    api: 'riftbound-content-v1';
    region: RiotRegion;
    locale: 'en';
    apiVersion: string; // data.version
    lastUpdated: string; // data.lastUpdated verbatim (CARD-062)
    mediaBaseUrl: string | null; // RIOT_MEDIA_BASE_URL used; null while unknown (CARD-055)
  };
  fetchedAt: string; // ISO 8601 UTC
  sets: CardSet[]; // sorted by code
  cards: PlayableCard[]; // sorted by cardKey
  printings: Printing[]; // sorted by printingId
}

export interface CardSet {
  code: string; // sets[].id upper case
  name: string; // sets[].longName (CARD-020)
  size: number | null; // sets[].size
  setOrder: number; // 0-based position in data.sets[] (CARD-071)
  releaseStatus: 'released' | 'preview' | null; // null = unknown (CARD-008, BLOCKED)
  printingCount: number;
}

export type CardCategory =
  | 'legend'
  | 'champion'
  | 'unit'
  | 'spell'
  | 'gear'
  | 'rune'
  | 'battlefield'
  | 'token'
  | 'unknown';

/** CARD-028 */
export interface CardStats {
  energy: number | null;
  might: number | null;
  mightBonus: number | null;
  cost: string | null; // pip string, e.g. '5C'
  powerPips: string | null; // e.g. 'CC'
  power: number | null; // count of pips when energy is a number
}

export interface PlayableCard {
  cardKey: string;
  name: string; // canonical (CARD-018)
  /** A Legend's "<champion>, <name>" (`Evelynn, Agony's Embrace`) when its champion is known (H-1412); else null. Show `friendlyName || name`. */
  friendlyName: string | null;
  riotName: string; // Riot name verbatim (CARD-019)
  subtitle: string | null; // Riot subtitle verbatim; '' -> null
  type: string; // typeIds[0] or ''
  typeIds: string[]; // cardTypeIds verbatim
  superTypeIds: string[]; // verbatim
  category: CardCategory; // CARD-024 mapping v2
  // null = unknown / not evaluated (CARD-029); never read null as false or []
  domains: string[] | null;
  isChampionUnit: boolean | null;
  championTag: string | null;
  isSignature: boolean | null;
  isPreview: boolean | null;
  stats: CardStats;
  keywords: string[]; // always [] (no keywords field live)
  tags: string[]; // tagIds verbatim
  text: string; // description verbatim
  effect: string | null;
  flavorText: string; // Riot verbatim, "" when the card has none, never null (CARD-015 0.6.6)
  printingIds: string[]; // in printingSortKey order (CARD-070)
  defaultPrintingId: string;
}

export type VariantKind =
  | 'base'
  | 'alt-art'
  | 'overnumbered'
  | 'special-alt'
  | 'ultimate'
  | 'showcase'
  | 'signature'
  | 'promo'
  | 'unknown';

export type CollectorForm = 'block' | 'fraction' | 'plain' | 'prefixed' | 'code';

export interface CollectorInfo {
  key: string; // '310', 'SP2/5', 'R1', '#…'
  block: string | null; // 'SP2', 'R', 'T'
  number: number | null;
  suffix: string | null; // 'A', '*'
  form: CollectorForm;
}

export interface Printing {
  printingId: string; // Riot id, e.g. 'OGN-310*/298'
  cardKey: string;
  setCode: string;
  collectorNumber: string; // id without 'SET-'
  collector: CollectorInfo;
  publicCode: string; // Riot publicCode (= id)
  rarity: string | null; // rarityId; '' -> null
  variant: { kind: VariantKind; label: string | null; evidence: string | null };
  recordTypes: string[]; // Riot recordType verbatim
  orientation: string | null;
  newUntil: string | null;
  altText: string | null;
  illustratorIds: string[];
  media: { cardImage: string | null; illustration: string | null }; // relative urls (CARD-055)
  // absolute; null when no media base is set. illustrationUrl: art only, null when the card has no `illustration`.
  art: { thumbnailUrl: string | null; fullUrl: string | null; illustrationUrl: string | null; artist: null };
  extra: Record<string, unknown>; // CARD-063
}

export type CardLookup =
  | { status: 'found'; cardKey: string; printingIds: string[]; note?: 'variant-not-found' }
  | { status: 'not-found' }
  | { status: 'ambiguous'; cardKeys: string[] };

/** data/variant-rules.json (CARD-041, CARD-045) */
export type VariantRuleWhen =
  | { field: string; equals?: string | string[]; pattern?: string; contains?: string }
  | { overSetSize: true };

export interface VariantRule {
  id: string;
  when: VariantRuleWhen;
  kind: VariantKind;
  source: string;
}

export interface VariantRulesFile {
  version: string;
  rules: VariantRule[];
}

export type NullCountedAttribute =
  | 'domains'
  | 'isChampionUnit'
  | 'championTag'
  | 'isSignature'
  | 'isPreview'
  | 'releaseStatus';

export interface IngestionReport {
  fetchedAt: string;
  catalogVersion: string;
  countsBySet: Record<string, number>;
  newSets: string[];
  setOrderChanged: string[];
  addedPrintings: string[];
  removedPrintings: string[];
  newProperties: string[];
  unmappedTypes: { printingId: string; typeIds: string[] }[];
  sourceOverrides: { printingId: string; field: 'cardTypeIds' | 'domainIds'; riot: string[]; used: string[] }[]; // CARD-065
  fieldConflicts: { cardKey: string; field: string; printingIds: string[] }[];
  collectorCollisions: { setCode: string; collectorKey: string; cardKeys: string[] }[];
  publicCodeMismatches: string[];
  setIdMismatches: string[];
  championTagUnresolved: string[]; // printingIds
  championTagMismatches: string[]; // printingIds
  legendNoChampion: string[]; // cardKeys of Legends with no friendlyName (no champion name found, H-1412)
  variantCounts: Record<VariantKind, number>;
  nullCounts: Record<NullCountedAttribute, number>;
}
