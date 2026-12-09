import type { ImportFillPlan, PlaceRef, PlacesInput } from '../../core/copies';
import { fillSources, folderOrder } from '../../core/copies';
import { CARD_INBOX } from '../collection/places-view';
import type { CommitMode } from './collection-commit';

const n = (v: number) => v.toLocaleString('en-US');
const copies = (v: number) => `${n(v)} ${v === 1 ? 'copy' : 'copies'}`;
const decks = (v: number) => `${n(v)} ${v === 1 ? 'deck' : 'decks'}`;

/**
 * SPEC-003 IMP-081 "Fill your decks?" step strings (title, explanation, buttons, the plan-changed line: *default,
 * proposed*; layout from the H-959 brief).
 */
export const FILL_TEXT = {
  title: 'Fill your decks?',
  lede: "These decks are short of cards you're adding. They take free copies, oldest deck first.",
  back: 'Back',
  cancel: 'Cancel',
  fill: { add: 'Add and fill decks', replace: 'Replace and fill decks' } satisfies Record<CommitMode, string>,
  skip: { add: 'Add without filling', replace: 'Replace without filling' } satisfies Record<CommitMode, string>,
  changed: 'Your decks changed. Check the plan and try again.',
  /** IMP-081 (b): "`<n>` cop(y/ies) into `<m>` deck(s)." */
  total: (copiesN: number, decksN: number) => `${copies(copiesN)} into ${decks(decksN)}.`,
} as const;

/** IMP-081 (b) row: "`<card name>` · `<n>` · from `<place>`". */
export const fillRowText = (card: string, count: number, places: string): string => `${card} · ${n(count)} · from ${places}`;

/** IMP-073 v0.21 deck sentence, with its leading space: " 3 copies went into 2 decks." ('' when nothing moved). */
export function fillSentence(plan: Pick<ImportFillPlan, 'taken' | 'decks'> | null): string {
  if (!plan || plan.taken < 1) return '';
  return ` ${copies(plan.taken)} went into ${decks(plan.decks.length)}.`;
}

/** One fill-step row: the card name (weight 500, Brief H-959 §3, H-985) and the rest of the IMP-081 (b) row text. */
export interface FillStepRow {
  readonly card: string;
  /** What follows the card name: " · <n> · from <places>". `card + rest` is the IMP-081 (b) row. */
  readonly rest: string;
}

export interface FillStepGroup {
  readonly deckId: string;
  readonly deckName: string;
  readonly rows: readonly FillStepRow[];
}

/** What the fill step shows; built from a `planImportFill` result with names. */
export interface FillStep {
  readonly mode: CommitMode;
  readonly plan: ImportFillPlan;
  readonly groups: readonly FillStepGroup[];
  readonly total: string;
}

/** IMP-081 (e): two plans are the same when every deck takes the same copies from the same places. */
export function sameFillPlan(a: ImportFillPlan, b: ImportFillPlan): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The fill step's view (IMP-081 (b)): one group per deck in plan order (oldest first), one row per card in the deck's
 * take order, with its places in take order (COPY-035 `<places>`). Null when the plan moves nothing (IMP-081 (a)).
 */
export function fillStep(input: PlacesInput, plan: ImportFillPlan, mode: CommitMode): FillStep | null {
  if (plan.taken < 1) return null;
  const folderNames = new Map(input.folders.folders.map((f) => [f.id, f.name] as const));
  const order = folderOrder(input.folders.folders).map((f) => f.id);
  const placeName = (p: PlaceRef) => (p.kind === 'folder' ? (folderNames.get(p.folderId) ?? CARD_INBOX) : CARD_INBOX);
  const groups = plan.decks.map((d) => {
    const cards: string[] = [];
    for (const m of d.moves) if (!cards.includes(m.cardKey)) cards.push(m.cardKey);
    const rows = cards.map((k) => {
      const moves = d.moves.filter((m) => m.cardKey === k);
      const count = moves.reduce((s, m) => s + m.count, 0);
      const card = input.catalog?.cards[k]?.name ?? k;
      return { card, rest: fillRowText(card, count, fillSources(moves, placeName, order)).slice(card.length) };
    });
    return { deckId: d.deckId, deckName: d.deckName, rows };
  });
  return { mode, plan, groups, total: FILL_TEXT.total(plan.taken, plan.decks.length) };
}

/** The user's answer on the step: write with the fill, write without it, Back (nothing written), or the dialog closed. */
export type FillAnswer = 'fill' | 'skip' | 'back' | 'cancel';

/** Shown with the step: the plan changed under it (IMP-081 (e)), or the write failed (IMP-072, IMP-080). */
export interface FillNote {
  readonly changed?: boolean;
  readonly error?: string;
}

/** The pause point the dialog gives the committer: show the step, resolve with the user's answer. */
export type AskFill = (step: FillStep, note: FillNote) => Promise<FillAnswer>;
