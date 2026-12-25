import { displayName } from '../../core/cards/display-names';
import type { CopyMove, PlaceRef, PlacesInput, RemovalChoice, RemovalPlan } from '../../core/copies';
import { choiceComplete, removalMoves, samePlace, suggestedChoice } from '../../core/copies';
import { printingOf } from '../../core/decks/printing-of';
import { CARD_INBOX } from '../collection/places-view';
import { printingCode, variantLabel } from '../collection/collection-view';
import type { CardKey, CopyKey, DeckLock, UserDeck } from '../storage/records';

/**
 * SPEC-003 IMP-050b / SPEC-015 COPY-062 "Where should the rest come from?" strings (*default, proposed*; RJ approved
 * the layout and defaults, H-725).
 */
export const REMOVAL_TEXT = {
  title: 'Where should the rest come from?',
  back: 'Back',
  cancel: 'Cancel',
  useSuggested: 'Use suggested',
  unlocksDeck: '(unlocks this deck)',
  replaceContinue: 'Replace collection',
  undoContinue: 'Undo import',
} as const;

/** IMP-050 / IMP-075 v0.30 as plain text (B6): "`<card name>` (`<printing label>`), `<r>` more to remove". On screen:
 *  the card with the chip "`<r>` more to remove" and the printing on a muted second line. */
export const removalLineText = (card: string, printing: string, r: number): string => `${card} (${printing}), ${removalChipText(r)}`;
export const removalChipText = (r: number): string => `${r} more to remove`;
/** Plain text (B6): "`<place>`, has `<h>`". On screen: the place with "Has `<h>`" on a muted second line. */
export const removalRowText = (place: string, has: number): string => `${place}, has ${has}`;
/** "These decks will be unlocked: `<names>`." (also for one deck, as IMP-050b words it). */
export const unlockedLineText = (names: readonly string[]): string => `These decks will be unlocked: ${names.join(', ')}.`;

export interface RemovalStepRow {
  readonly place: PlaceRef;
  /** Plain text, "Main binder, has 1". */
  readonly text: string;
  /** The place's name, and "Has 1" for its muted second line. */
  readonly name: string;
  readonly hasText: string;
  readonly has: number;
  readonly suggested: number;
  /** A locked deck's row: "(unlocks this deck)"; the deck's name for the last line. */
  readonly unlocksDeck: string | null;
}
export interface RemovalStepLine {
  readonly cardKey: CardKey;
  readonly copyKey: CopyKey;
  /** Plain text, "Ion Arc (OGN-012), 1 more to remove". */
  readonly text: string;
  /** The parts on screen: the card, the printing (second line), the chip. */
  readonly card: string;
  readonly printing: string;
  readonly chip: string;
  readonly toRemove: number;
  readonly rows: readonly RemovalStepRow[];
}
/** What the removal step shows; built from a `planRemoval` result with names. */
export interface RemovalStep {
  readonly plan: RemovalPlan;
  readonly lines: readonly RemovalStepLine[];
  /** The Continue label ("Replace collection" / "Undo import"). */
  readonly continueLabel: string;
}

/** The printing label of a card's copy key, as Collection shows it ("OGN-012", "OGN-012a Showcase", "Printing not specified"). */
export function copyKeyLabel(input: Pick<PlacesInput, 'catalog'>, cardKey: CardKey, ck: CopyKey): string {
  if (ck === 'u') return 'Printing not specified';
  const p = input.catalog ? printingOf(input.catalog, cardKey, ck) : undefined;
  if (!p) return ck.split('!')[0]; // CARD-082: never the part from "!"
  const v = variantLabel(p);
  return v ? `${printingCode(p)} ${v}` : printingCode(p);
}

/** The removal step's view (null when the plan has no lines: Card Inbox covers it, so the step is skipped). */
export function removalStep(input: PlacesInput, plan: RemovalPlan, continueLabel: string): RemovalStep | null {
  if (plan.lines.length === 0) return null;
  const folders = new Map(input.folders.folders.map((f) => [f.id, f.name] as const));
  const decks = new Map(input.decks.map((d) => [d.id, d.name] as const));
  const placeName = (p: PlaceRef) =>
    p.kind === 'none' ? CARD_INBOX : p.kind === 'folder' ? (folders.get(p.folderId) ?? CARD_INBOX) : (decks.get(p.deckId) ?? '');
  const nameOf = (k: string) => {
    const c = input.catalog?.cards[k];
    return c ? displayName(c) : k;
  };
  return {
    plan,
    continueLabel,
    lines: plan.lines.map((l) => ({
      cardKey: l.cardKey,
      copyKey: l.copyKey,
      toRemove: l.toRemove,
      text: removalLineText(nameOf(l.cardKey), copyKeyLabel(input, l.cardKey, l.copyKey), l.toRemove),
      card: nameOf(l.cardKey),
      printing: copyKeyLabel(input, l.cardKey, l.copyKey),
      chip: removalChipText(l.toRemove),
      rows: l.options.map((o) => ({
        place: o.place,
        has: o.has,
        suggested: o.suggested,
        text: removalRowText(placeName(o.place), o.has),
        name: placeName(o.place),
        hasText: `Has ${o.has}`,
        unlocksDeck: o.unlocksDeck ? placeName(o.place) : null,
      })),
    })),
  };
}

/** The decks the steppers would unlock, in line and row order, once each. */
export function unlockedNames(step: RemovalStep, counts: readonly (readonly number[])[]): string[] {
  const out: string[] = [];
  step.lines.forEach((l, i) =>
    l.rows.forEach((r, j) => {
      if (r.unlocksDeck && (counts[i]?.[j] ?? 0) > 0 && !out.includes(r.unlocksDeck)) out.push(r.unlocksDeck);
    }),
  );
  return out;
}

/** The steppers as a `RemovalChoice`. */
export function choiceOf(step: RemovalStep, counts: readonly (readonly number[])[]): RemovalChoice {
  return step.lines.flatMap((l, i) =>
    l.rows
      .map((r, j) => ({ cardKey: l.cardKey, copyKey: l.copyKey, place: r.place, count: counts[i]?.[j] ?? 0 }))
      .filter((c) => c.count > 0),
  );
}

/** COPY-062: Continue only when every line adds up to its `r`. */
export const stepComplete = (step: RemovalStep, counts: readonly (readonly number[])[]): boolean =>
  choiceComplete(step.plan, choiceOf(step, counts));

/**
 * The steppers of an earlier answer (H-959 §1: Back from the fill step to a Replace keeps the user's counts); the
 * suggestion when there was none.
 */
export function countsOfChoice(step: RemovalStep, choice: RemovalChoice | null | undefined): number[][] {
  if (!choice?.length) return suggestedCounts(step);
  return step.lines.map((l) =>
    l.rows.map(
      (r) => choice.find((c) => c.cardKey === l.cardKey && c.copyKey === l.copyKey && samePlace(c.place, r.place))?.count ?? 0,
    ),
  );
}

/** The prefilled (suggested) steppers. */
export const suggestedCounts = (step: RemovalStep): number[][] => step.lines.map((l) => l.rows.map((r) => r.suggested));

/**
 * What a confirmed removal writes (IMP-050a, COPY-105): the re-keyed deck copies, the Card Inbox copies and every chosen
 * place's copies out, and the locked decks that lose copies (unlocked, COPY-056). With no step, the suggested choice
 * is empty (there are no lines) and only Card Inbox and re-keyed copies move.
 */
export function removalWrite(input: PlacesInput, plan: RemovalPlan, choice: RemovalChoice | null): { moves: CopyMove[]; unlockedDeckIds: string[] } {
  return removalMoves(input, plan, choice ?? suggestedChoice(plan));
}

// ---- COPY-064: the places an import commit changed, so its Undo can put them back.

/** A canonical text of every folder's and deck's placements: equal when nothing was moved since. */
const sortObj = (o: unknown): unknown =>
  o && typeof o === 'object' && !Array.isArray(o)
    ? Object.fromEntries(
        Object.keys(o as Record<string, unknown>)
          .sort()
          .map((k) => [k, sortObj((o as Record<string, unknown>)[k])]),
      )
    : o;

/** A canonical text of one deck's copies (COPY-064 v0.4: equal when the deck's copies were not changed since). */
export const deckCopiesKey = (deck: Pick<UserDeck, 'copies'>): string => JSON.stringify(sortObj(deck.copies ?? {}));

export function placesKey(input: Pick<PlacesInput, 'folders' | 'decks'>): string {
  const decks = [...input.decks].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map((d: UserDeck) => [d.id, sortObj(d.copies ?? {})]);
  return JSON.stringify([sortObj(input.folders.placements), decks]);
}

/** The places an import commit changed (COPY-064): its moves and the locks it dropped, to restore on Undo. */
export interface CommitPlaces {
  readonly moves: readonly CopyMove[];
  readonly unlocked: readonly DeckLock[];
  /** `placesKey` right after the commit; Undo restores the places only while it still matches. */
  readonly key: string;
  /** COPY-064 v0.4: the import fill's moves (also in `moves`), for a deck-by-deck Undo when other places changed. */
  readonly fill?: readonly CopyMove[];
  /** COPY-064 v0.4: `deckCopiesKey` of each filled deck right after the commit. */
  readonly fillDecks?: Readonly<Record<string, string>>;
}
