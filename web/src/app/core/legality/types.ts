/**
 * SPEC-002 v0.8.1 Deck Legality data contract (browser copy; `web/` can't import from `services/`). Keep in sync with
 * the spec and with brain/05-Services/API Contracts.md ("Deck legality engine"). The ban-list shapes are the ones
 * Decks already reads (`core/decks/types`), re-exported here.
 */
import type { BanKind, BanListFile, CardCategory, FormatId, IsoDate, RegionId, VariantKind } from '../decks/types';

export type {
  BanEntry,
  BanKind,
  BanList,
  BanListFile,
  BanStatus,
  BanWave,
  IsoDate,
  RegionId,
} from '../decks/types';

/**
 * SPEC-002 v0.8 LEGAL-F01: the offered deck formats, `standard` and `2v2` (the stored `FormatId`). Sealed, Draft,
 * 2v2 Sealed and free-for-all are never offered (LEGAL-F07); `evaluateLegality` rejects any other id.
 */
export type LegalityFormatId = FormatId;
export type Zone = 'legend' | 'champion' | 'main' | 'sideboard' | 'runes' | 'battlefields';

// ---------- Inputs ----------
export interface DeckEntry {
  name: string;
  qty: number;
}

export interface DeckInput {
  legend: string | null;
  chosenChampion: string | null;
  main: DeckEntry[];
  sideboard: DeckEntry[];
  runes: DeckEntry[];
  battlefields: DeckEntry[];
}

export interface LegalityRequest {
  deck: DeckInput;
  format: LegalityFormatId;
  /** Default `'global'` (LEGAL-B03). */
  region?: RegionId;
  /** A calendar date only, no time or zone (LEGAL-R02, LEGAL-B12). */
  asOf: IsoDate;
}

// ---------- Card view required from SPEC-001 ----------
export interface LegalityPrinting {
  setCode: string;
  collectorNumber: string;
  variant: { kind: VariantKind };
}

export interface LegalityCardView {
  cardKey: string;
  /** The name messages show: `legalityCatalog` puts the display name here (H-1412). */
  name: string;
  /** H-1412: a Legend's "<champion>, <name>"; shown through `displayName` (= `friendlyName || name`). */
  friendlyName?: string | null;
  /** Riot `name` (SPEC-001 CARD-019); CARD-039 builds `"<champion>, <Legend>"` from it (LEGAL-019a). */
  riotName?: string;
  type: string;
  category: CardCategory;
  domains: string[] | null;
  isChampionUnit: boolean | null;
  isSignature: boolean | null;
  championTag: string | null;
  printings: LegalityPrinting[];
}

export interface LegalitySetView {
  code: string;
  releaseStatus: 'released' | 'preview' | null;
}

/** The catalog snapshot the evaluator reads (LEGAL-R01): cards by `cardKey`, sets, and SPEC-001 `catalogVersion`. */
export interface LegalityCatalog {
  catalogVersion: string;
  cards: Readonly<Record<string, LegalityCardView>>;
  sets: readonly LegalitySetView[];
  /**
   * LEGAL-C10: is this printing stamped SAMPLE? SPEC-001 CARD-044 has no field for the marker yet (BLOCKED, H-020), so
   * the catalog built from the API never marks one (`NO_SAMPLE_MARKER`); tests pass their own predicate.
   */
  isSample?: (card: LegalityCardView, printing: LegalityPrinting) => boolean;
}

// ---------- Output ----------
export type RuleStatus = 'pass' | 'fail' | 'warning' | 'not_evaluated';
export type Severity = 'error' | 'warning';

export interface Violation {
  severity: Severity;
  message: string;
  cardName?: string;
  cardKey?: string;
  zone?: Zone;
  expected?: number | string;
  actual?: number | string;
  banWaveId?: string;
  effectiveDate?: IsoDate;
}

export interface RuleResult {
  ruleId: string;
  title: string;
  status: RuleStatus;
  summary: string;
  violations: Violation[];
  notEvaluatedReason?: string;
  /** LEGAL-R09: the same reasons, structured, in the order of `notEvaluatedReason`; present when not_evaluated. */
  notEvaluatedItems?: NotEvaluatedItem[];
  source: string;
}

/** LEGAL-R09: one not-checked reason. `text` is the full single-line reason as in `notEvaluatedReason`. */
export interface NotEvaluatedItem {
  text: string;
  /** The text before the colon ("Missing champion data for"); only with `cardNames`. */
  label?: string;
  /** Distinct card names in engine order; absent for a reason with no list. */
  cardNames?: string[];
}

export interface UpcomingBan {
  cardKey: string;
  name: string;
  kind: BanKind;
  change: 'ban' | 'unban';
  announced: IsoDate;
  effective: IsoDate;
  waveId: string;
}

export interface LegalityResult {
  verdict: 'legal' | 'illegal' | 'incomplete';
  format: LegalityFormatId;
  region: RegionId;
  asOf: IsoDate;
  banListDataVersion: string;
  formatsDataVersion: string;
  catalogVersion: string;
  counts: { main: number; sideboard: number; runes: number; battlefields: number };
  rules: RuleResult[];
  upcomingBans: UpcomingBan[];
  /** v0.8 LEGAL-T04: informational lines that never change the verdict. v0.8.1: always `[]` (the notice is shelved). */
  notices: string[];
}

// ---------- v0.8 team check (LEGAL-T01…T04) ----------
export interface TeamRequest {
  deckA: DeckInput;
  deckB: DeckInput;
  /** Default `'global'`. The format is always `'2v2'` (LEGAL-T01). */
  region?: RegionId;
  asOf: IsoDate;
}

export type TeamRuleId = 'LEGAL-T02' | 'LEGAL-T03';

export interface TeamViolation {
  ruleId: TeamRuleId;
  message: string;
  cardName: string;
  cardKey: string;
}

export interface TeamRuleResult {
  ruleId: TeamRuleId;
  title: string;
  status: RuleStatus;
  summary: string;
  violations: TeamViolation[];
  notEvaluatedReason?: string;
}

export interface TeamResult {
  /** LEGAL-R04 over `a.rules`, `b.rules` and `teamRules`. */
  verdict: 'legal' | 'illegal' | 'incomplete';
  /** Deck A evaluated alone as `2v2`. */
  a: LegalityResult;
  b: LegalityResult;
  teamRules: TeamRuleResult[];
}

/** v0.8 LEGAL-F08: the status chip of a deck's other format ("2v2: legal" / "2v2: not legal" / "2v2: not checked"). */
export interface FormatChip {
  format: LegalityFormatId;
  verdict: 'legal' | 'illegal' | 'incomplete';
  text: string;
}

// ---------- data/formats.json ----------
export interface DeckRules {
  mainDeckSize: number;
  mainDeckSizeMode: 'exact' | 'minimum';
  copyLimit: number | null;
  signatureLimit: number;
  runeDeckSize: number;
  battlefieldCount: number;
  sideboardMax: number;
}

export interface SetLegality {
  code: string;
  legalFrom: IsoDate | null;
  legalUntil: IsoDate | null;
  basis: 'riot-date' | 'riot-listing';
  sourceUrl: string;
  research: string;
}

export interface FormatDef {
  id: LegalityFormatId | (string & {});
  name: string;
  official: true;
  supported: boolean;
  deckRules: DeckRules;
  /** v0.8 LEGAL-F03: read `sets` and `excludedSets` from this format (`2v2` → `standard`); one level only. */
  setsSameAs?: LegalityFormatId;
  /** Empty when `setsSameAs` is set. */
  sets: Record<RegionId, SetLegality[]>;
  /** Not legal as sets, legal by name (LEGAL-C07): `['OPP', 'JDG', 'PR']`. */
  excludedSets: string[];
  /** Free text for people reading the file (e.g. why `excludedSets` holds the promo groupings); never read by code. */
  notes?: string;
}

export interface FormatsFile {
  /** v0.8: 3 adds `setsSameAs` and the `2v2` entry (`sideboardStatus` is shelved, v0.8.1, and not in the file). */
  schemaVersion: 3;
  dataVersion: string;
  lastVerified: IsoDate;
  formats: FormatDef[];
}

/** The two data files the evaluator needs next to the catalog. */
export interface LegalityData {
  bans: BanListFile;
  formats: FormatsFile;
}
