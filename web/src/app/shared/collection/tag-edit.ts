import { tagIdsOn, tagTargets } from '../../core/decks/tag-targets';
import type { CollectionCatalogView } from '../../core/decks/types';
import { LIMITS, type StoredCollection, type StoredTags, type Tag, type TagId, type TagTarget } from '../storage/records';
import { type RandomInt, cryptoRandomInt, newTagId } from '../storage/tag-id';

/**
 * SPEC-007 0.28 section P (H-1029; RJ 2026-12-09: "Bring the tag editor only to collection"): the pure rules of the
 * Collection tag editor. COLL-021 / COLL-022 name rules, COLL-023 rename, COLL-025 delete, COLL-026 assign, COLL-080 /
 * COLL-084 the exclude flag and its counts, COLL-127 / COLL-128 wording. No Angular and no storage here: every edit takes
 * a `StoredTags` and returns the next one (or an error), and the page writes it through `TagStore.save` (COLL-129 (a)).
 * With `owned` given, a target also has the tags stored under the other ids of its printing (CARD-088, H-1775): a tag is
 * put on the target itself and taken off all of them.
 */

/** COLL-127 / COLL-128 / COLL-129 wording (*default, proposed*). */
export const TAG_TEXT = {
  title: 'Your tags',
  /** H-1037: the list's own heading, not a second "Your tags" (WCAG 2.4.6; wording *default, proposed*). */
  listHeading: 'Tags',
  button: 'Tags',
  empty: 'No tags yet.',
  nameLabel: 'Tag name',
  create: 'Create tag',
  excludeLabel: 'Exclude from decks',
  /** COLL-082 help text. */
  excludeHelp: "Doesn't count as owned in decks.",
  excludedMarker: 'Excluded from decks',
  needName: 'Enter a tag name.',
  tooLong: 'A tag name can be at most 40 characters.',
  /** COLL-022 "no control characters" has no wording in the spec (builder's text). */
  control: "A tag name can't contain control characters.",
  tooMany: 'You can have at most 200 tags.',
  /** COLL-128 (c) / AC 65: the 20-tag limit on a printing target (`p:<printingId>`). */
  perTarget: 'A printing can have at most 20 tags.',
  /** COLL-128 (c) / AC 65 (0.28.2): the same limit on the unassigned target (`u:<cardKey>`). */
  perTargetUnassigned: 'Copies with no printing chosen can have at most 20 tags.',
  addLabel: 'Add a tag',
  saveFailed: "Your tags couldn't be saved.",
  done: 'Done',
  rename: 'Rename',
  delete: 'Delete',
  save: 'Save',
  cancel: 'Cancel',
  turnOn: 'Turn on',
  turnOff: 'Turn off',
  deleteTag: 'Delete tag',
} as const;

export const duplicateText = (label: string): string => `You already have a tag called “${label}”.`;
export const createOption = (label: string): string => `Create “${label}”`;
export const addedStatus = (label: string): string => `Added tag “${label}”.`;
export const removedStatus = (label: string): string => `Removed tag “${label}”.`;
export const deletedNotice = (label: string): string => `Tag “${label}” deleted.`;

const plural = (n: number, one: string, many: string): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** COLL-127 (b): "`<c>` copies", "1 copy", "No copies". */
export function copiesText(c: number): string {
  return c === 0 ? 'No copies' : plural(c, 'copy', 'copies');
}

/** COLL-021: trimmed, internal whitespace collapsed to one space, NFC. */
export function normalizeTagLabel(text: string): string {
  return text.normalize('NFC').replace(/\s+/gu, ' ').trim();
}

/** COLL-021: the tag key, the case fold of the normalized label (uniqueness is case-insensitive). */
export function tagKeyOf(text: string): string {
  return normalizeTagLabel(text).toLowerCase().normalize('NFC');
}

/** COLL-022: label length in characters (code points), after normalization. */
const lengthOf = (label: string): number => [...label].length;

/** Tags in COLL-127 (b) order: by tag key, then id. */
export function sortedTags(tags: readonly Tag[]): Tag[] {
  return [...tags].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function findByKey(stored: StoredTags, key: string): Tag | null {
  return stored.tags.find((t) => t.key === key) ?? null;
}

/** COLL-021 / COLL-022 checks on a typed name (no duplicate check). Null = fine. */
export function labelError(text: string): string | null {
  const label = normalizeTagLabel(text);
  if (!label) return TAG_TEXT.needName;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f-\u009f]/u.test(label)) return TAG_TEXT.control;
  if (lengthOf(label) > LIMITS.maxTagLabel) return TAG_TEXT.tooLong;
  return null;
}

export type TagEdit = { ok: true; tags: StoredTags; tag: Tag } | { ok: false; error: string };

/** COLL-129 (a): a new record with a new `updatedAt` (`schemaVersion` 3); the rest is shared, never mutated. */
function next(stored: StoredTags, now: string, patch: Partial<Pick<StoredTags, 'tags' | 'assignments'>>): StoredTags {
  return { schemaVersion: 3, updatedAt: now, tags: patch.tags ?? stored.tags, assignments: patch.assignments ?? stored.assignments };
}

/**
 * COLL-127 (a): create a tag in the Your tags dialog. A name whose key exists is **refused** (the error names the
 * existing label); the new tag gets a `t_` id (COLL-071), `createdAt` now, no colour, the chosen flag.
 */
export function createTag(
  stored: StoredTags,
  text: string,
  excludeFromDecks: boolean,
  now: string,
  random: RandomInt = cryptoRandomInt,
  taken: ReadonlySet<string> = new Set(),
): TagEdit {
  const err = labelError(text);
  if (err) return { ok: false, error: err };
  const label = normalizeTagLabel(text);
  const key = tagKeyOf(label);
  const dup = findByKey(stored, key);
  if (dup) return { ok: false, error: duplicateText(dup.label) };
  if (stored.tags.length >= LIMITS.maxTags) return { ok: false, error: TAG_TEXT.tooMany };
  const ids = new Set<string>([...taken, ...stored.tags.map((t) => t.id)]);
  const tag: Tag = { id: newTagId(ids, random), label, key, colour: null, excludeFromDecks, createdAt: now };
  return { ok: true, tag, tags: next(stored, now, { tags: [...stored.tags, tag] }) };
}

/**
 * COLL-127 (c) / COLL-023: rename keeps the id, the flag and the assignments. A key equal to **another** tag's key is
 * refused (no merge, COLL-024 deferred); a change of case or spacing of its own label is allowed.
 */
export function renameTag(stored: StoredTags, id: TagId, text: string, now: string): TagEdit {
  const tag = stored.tags.find((t) => t.id === id);
  if (!tag) return { ok: false, error: TAG_TEXT.saveFailed };
  const err = labelError(text);
  if (err) return { ok: false, error: err };
  const label = normalizeTagLabel(text);
  const key = tagKeyOf(label);
  const other = stored.tags.find((t) => t.key === key && t.id !== id);
  if (other) return { ok: false, error: duplicateText(other.label) };
  const renamed: Tag = { ...tag, label, key };
  return { ok: true, tag: renamed, tags: next(stored, now, { tags: stored.tags.map((t) => (t.id === id ? renamed : t)) }) };
}

/** COLL-127 (d): set the "Exclude from decks" flag (COLL-080). */
export function setExclude(stored: StoredTags, id: TagId, on: boolean, now: string): TagEdit {
  const tag = stored.tags.find((t) => t.id === id);
  if (!tag) return { ok: false, error: TAG_TEXT.saveFailed };
  const changed: Tag = { ...tag, excludeFromDecks: on };
  return { ok: true, tag: changed, tags: next(stored, now, { tags: stored.tags.map((t) => (t.id === id ? changed : t)) }) };
}

/** COLL-127 (e) / COLL-025: removes the tag and every assignment of it, dormant ones included. */
export function deleteTag(stored: StoredTags, id: TagId, now: string): TagEdit {
  const tag = stored.tags.find((t) => t.id === id);
  if (!tag) return { ok: false, error: TAG_TEXT.saveFailed };
  const assignments: Record<TagTarget, TagId[]> = {};
  for (const [target, ids] of Object.entries(stored.assignments)) {
    const kept = ids.filter((x) => x !== id);
    if (kept.length) assignments[target] = kept;
  }
  return { ok: true, tag, tags: next(stored, now, { tags: stored.tags.filter((t) => t.id !== id), assignments }) };
}

/** COLL-128 (c) / AC 65: the 20-tag limit text for this target (`u:` copies with no printing chosen, else a printing). */
const perTargetError = (target: TagTarget) => (target.startsWith('u:') ? TAG_TEXT.perTargetUnassigned : TAG_TEXT.perTarget);

/** CARD-088: the stored targets a target's tags are read from: itself first. Itself alone when two cards share it (CARD-087 (d)). */
function sameTargets(target: TagTarget, owned?: OwnedTargets): readonly TagTarget[] {
  const own = owned?.get(target)?.filter((e) => e.targets[0] === target) ?? [];
  return own.length === 1 ? own[0].targets : [target];
}
const idsOn = (stored: StoredTags, target: TagTarget, owned?: OwnedTargets): readonly TagId[] => tagIdsOn(stored, sameTargets(target, owned));

/** Takes the tag off each of `targets` in `assignments` (a draft); a target left with no tag loses its entry. Returns those that had it. */
function takeOff(assignments: Record<TagTarget, TagId[]>, targets: readonly TagTarget[], id: TagId): TagTarget[] {
  const had = targets.filter((t) => assignments[t]?.includes(id));
  for (const t of had) {
    const kept = assignments[t].filter((x) => x !== id);
    if (kept.length) assignments[t] = kept;
    else delete assignments[t];
  }
  return had;
}

/** COLL-128 (c): put an existing tag on one target (a no-op error-free result when it is already there). */
export function assignTag(stored: StoredTags, target: TagTarget, id: TagId, now: string, owned?: OwnedTargets): TagEdit {
  const tag = stored.tags.find((t) => t.id === id);
  if (!tag) return { ok: false, error: TAG_TEXT.saveFailed };
  const on = idsOn(stored, target, owned);
  if (on.includes(id)) return { ok: true, tag, tags: stored };
  if (on.length >= LIMITS.maxTagsPerTarget) return { ok: false, error: perTargetError(target) };
  const cur = stored.assignments[target] ?? [];
  return { ok: true, tag, tags: next(stored, now, { assignments: { ...stored.assignments, [target]: [...cur, id] } }) };
}

/**
 * COLL-128 (c): the card dialog's "Add a tag" with typed text: an existing key is **reused** (never an error, COLL-021);
 * otherwise the tag is created (flag off) and put on the target in one step.
 */
export function addTagByLabel(
  stored: StoredTags,
  target: TagTarget,
  text: string,
  now: string,
  random: RandomInt = cryptoRandomInt,
  taken: ReadonlySet<string> = new Set(),
  owned?: OwnedTargets,
): TagEdit {
  const existing = findByKey(stored, tagKeyOf(text));
  if (existing) return assignTag(stored, target, existing.id, now, owned);
  const err = labelError(text);
  if (err) return { ok: false, error: err };
  if (idsOn(stored, target, owned).length >= LIMITS.maxTagsPerTarget) return { ok: false, error: perTargetError(target) };
  const made = createTag(stored, text, false, now, random, taken);
  if (!made.ok) return made;
  return assignTag(made.tags, target, made.tag.id, now, owned);
}

/** COLL-128 (b): take a tag off one target. */
export function unassignTag(stored: StoredTags, target: TagTarget, id: TagId, now: string, owned?: OwnedTargets): TagEdit {
  const tag = stored.tags.find((t) => t.id === id);
  if (!tag) return { ok: false, error: TAG_TEXT.saveFailed };
  const assignments = { ...stored.assignments };
  if (!takeOff(assignments, sameTargets(target, owned), id).length) return { ok: true, tag, tags: stored };
  return { ok: true, tag, tags: next(stored, now, { assignments }) };
}

/** COLL-128 (b): the tags on one target, in tag-key order (ids of unknown tags are left out). */
export function tagsOn(stored: StoredTags, target: TagTarget, owned?: OwnedTargets): Tag[] {
  const ids = new Set(idsOn(stored, target, owned));
  return sortedTags(stored.tags.filter((t) => ids.has(t.id)));
}

/** COLL-128 (c): the type-ahead options: tags not on the target whose key starts with the typed text's key. */
export function tagSuggestions(stored: StoredTags, target: TagTarget, text: string, owned?: OwnedTargets): Tag[] {
  const on = new Set(idsOn(stored, target, owned));
  const q = tagKeyOf(text);
  return sortedTags(stored.tags.filter((t) => !on.has(t.id) && t.key.startsWith(q)));
}

// ---------------------------------------------------------------- counts

/** One owned entry: a card's copies under one printing id (count ≥ 1), or its unassigned copies (≥ 1). */
export interface OwnedEntry {
  readonly cardKey: string;
  readonly count: number;
  /**
   * Its tag targets: its own (`p:<printingId>` or `u:<cardKey>`) first, then the printing's other ids (CARD-088), without
   * one another card owns copies under: an edit never touches that card's tags.
   */
  readonly targets: readonly TagTarget[];
}
/** Per stored tag target, the owned entries that carry its tags: more than one where ids of one printing, or two cards, meet. */
export type OwnedTargets = ReadonlyMap<TagTarget, readonly OwnedEntry[]>;

/** The owned entries by tag target. Without the catalog, each entry has only its own target. */
export function ownedTargets(collection: StoredCollection | null, catalog: CollectionCatalogView | null = null): OwnedTargets {
  const entries: OwnedEntry[] = [];
  /** Own target → its card; null when two cards share it. */
  const ownerOf = new Map<TagTarget, string | null>();
  const add = (cardKey: string, printingId: string | null, count: number) => {
    const targets = tagTargets(catalog, cardKey, printingId);
    entries.push({ cardKey, count, targets });
    ownerOf.set(targets[0], ownerOf.has(targets[0]) ? null : cardKey);
  };
  for (const [cardKey, rec] of Object.entries(collection?.cards ?? {})) {
    let assigned = 0;
    for (const [pid, n] of Object.entries(rec.byPrinting)) {
      if (n > 0) add(cardKey, pid, n);
      assigned += Math.max(0, n);
    }
    const unassigned = rec.quantity - assigned;
    if (unassigned > 0) add(cardKey, null, unassigned);
  }
  const out = new Map<TagTarget, OwnedEntry[]>();
  for (const e of entries) {
    const targets = e.targets.filter((t, i) => i === 0 || !ownerOf.has(t) || ownerOf.get(t) === e.cardKey);
    const entry = { ...e, targets };
    for (const t of targets) {
      const list = out.get(t);
      if (list) list.push(entry);
      else out.set(t, [entry]);
    }
  }
  return out;
}

/** The owned entries carrying tags of any of `targets`, each once. */
const entriesOn = (owned: OwnedTargets, targets: readonly TagTarget[]): Set<OwnedEntry> => new Set(targets.flatMap((t) => owned.get(t) ?? []));

/** The distinct cards and the copies of `entries`. */
function usageSum(entries: Iterable<OwnedEntry>): TagUsage {
  const cards = new Set<string>();
  let copies = 0;
  for (const e of entries) {
    cards.add(e.cardKey);
    copies += e.count;
  }
  return { cards: cards.size, copies };
}

export interface TagUsage {
  /** Distinct cards with an owned entry carrying the tag. */
  readonly cards: number;
  /** Σ counts of those entries (dormant assignments count 0, COLL-029). */
  readonly copies: number;
}

/** The owned entries carrying the tag, each once, whichever of its targets the tag is stored on. */
const entriesWith = (stored: StoredTags, owned: OwnedTargets, id: TagId): OwnedEntry[] => [
  ...entriesOn(owned, Object.keys(stored.assignments).filter((t) => stored.assignments[t].includes(id))),
];

/** COLL-127 (b) / (e): the owned cards and copies carrying the tag. */
export function tagUsage(stored: StoredTags, owned: OwnedTargets, id: TagId): TagUsage {
  return usageSum(entriesWith(stored, owned, id));
}

/**
 * COLL-127 (d) / (e), COLL-084: the copies whose Decks count the tag's flag decides: entries carrying this tag and no
 * other excluded tag (`c'`), and their cards (`k`).
 */
export function flagEffect(stored: StoredTags, owned: OwnedTargets, id: TagId): TagUsage {
  const others = new Set(stored.tags.filter((t) => t.excludeFromDecks && t.id !== id).map((t) => t.id));
  return usageSum(entriesWith(stored, owned, id).filter((e) => !tagIdsOn(stored, e.targets).some((x) => others.has(x))));
}

/** COLL-127 (d): the confirmation body, or null when flipping changes no Decks count (it applies at once). */
export function excludeConfirm(on: boolean, effect: TagUsage): { body: string; confirm: string } | null {
  if (effect.copies < 1) return null;
  const what = `${plural(effect.copies, 'copy', 'copies')} of ${plural(effect.cards, 'card', 'cards')}`;
  return on
    ? { body: `${what} will no longer count in your decks.`, confirm: TAG_TEXT.turnOn }
    : { body: `${what} will count in your decks again.`, confirm: TAG_TEXT.turnOff };
}

/** COLL-127 (e): the delete confirmation's title, body and (excluded tag, x ≥ 1) note. */
export function deleteConfirm(tag: Tag, usage: TagUsage, effect: TagUsage): { title: string; body: string; note?: string } {
  const body =
    usage.copies === 0
      ? "It isn't on any card."
      : `Removed from ${plural(usage.cards, 'card', 'cards')}.`;
  const x = tag.excludeFromDecks ? effect.copies : 0;
  return {
    title: `Delete the tag “${tag.label}”?`,
    body,
    ...(x >= 1 ? { note: `${plural(x, 'copy', 'copies')} will count in your decks again.` } : {}),
  };
}

// ---------------------------------------------------------------- bulk tagging (COLL-027, v0.35, H-1144)

/** COLL-027 wording (*default, proposed*, Open question 24). */
export const BULK_TAG_TEXT = {
  action: 'Tags…',
  whatToDo: 'What to do',
  add: 'Add',
  remove: 'Remove',
  tagLabel: 'Tag',
  clear: 'Clear tag',
  pickTag: 'Pick a tag.',
  allHave: 'Already tagged.',
  noneHas: 'None of the selected cards has a tag.',
  allFull: 'Every selected card already has 20 tags.',
  /** COLL-027 (e) mixed case (SPEC-007 0.37, H-1150): some carry the tag, the rest are at 20 tags. */
  hasOrFull: "Can't add (20-tag limit).",
  gone: 'That tag no longer exists.',
  addTag: 'Add tag',
  removeTag: 'Remove tag',
  cancel: 'Cancel',
} as const;

export type BulkMode = 'add' | 'remove';
/** An existing tag by id, or typed text (reused by key, else created; Add only). */
export type BulkPick = { id: TagId } | { text: string };

/** COLL-027 (l): the result of one bulk edit; the notice, the confirmation count and Undo read the same lists. */
export interface BulkDone {
  readonly ok: true;
  readonly tags: StoredTags;
  readonly tag: Tag;
  readonly mode: BulkMode;
  /** The action created the tag (Undo deletes it if nothing else carries it). */
  readonly created: boolean;
  /** The targets that changed (a). */
  readonly changed: readonly TagTarget[];
  /** Add: already had the tag; Remove: didn't have it (s). */
  readonly unchanged: readonly TagTarget[];
  /** Add only: already at 20 tags, skipped (l). */
  readonly skipped: readonly TagTarget[];
  /** The stored targets written: `changed`, or in Remove those of their printings that had the tag (CARD-088). */
  readonly written: readonly TagTarget[];
}
export type BulkEdit = BulkDone | { ok: false; error: string };

const cards = (n: number) => plural(n, 'card', 'cards');

/** COLL-027 (d): "Tags for `<n>` cards" ("Tags for 1 card"). */
export const bulkTitle = (n: number): string => `Tags for ${cards(n)}`;
/** COLL-027 (d): "Add to `<n>` cards" / "Remove from `<n>` cards". */
export const bulkPrimary = (mode: BulkMode, n: number): string => (mode === 'add' ? `Add to ${cards(n)}` : `Remove from ${cards(n)}`);
/** COLL-027 (d): the pick's line in Add. */
export const bulkOnLine = (k: number, n: number): string => `On ${k.toLocaleString('en-US')} of ${n.toLocaleString('en-US')} selected cards.`;
/** COLL-027 (d): a Remove option's count. */
export const bulkOnOption = (k: number, n: number): string => `on ${k.toLocaleString('en-US')} of ${cards(n)}`;

/** COLL-027 (c): one target per selected tile, each once, in selection order. */
const uniqueTargets = (targets: readonly TagTarget[]): TagTarget[] => [...new Set(targets)];

/** COLL-027 (d): how many of the targets carry the tag (k). */
export function bulkCount(stored: StoredTags, targets: readonly TagTarget[], id: TagId, owned?: OwnedTargets): number {
  return uniqueTargets(targets).filter((t) => idsOn(stored, t, owned).includes(id)).length;
}

/** COLL-027 (d) Add: **all** the user's tags whose key starts with the typed text (not only tags missing somewhere). */
export function bulkSuggestions(stored: StoredTags, text: string): Tag[] {
  const q = tagKeyOf(text);
  return sortedTags(stored.tags.filter((t) => t.key.startsWith(q)));
}

/** COLL-027 (d) Remove: one option per tag carried by at least one target, in tag-key order, with its k. */
export function bulkRemoveOptions(stored: StoredTags, targets: readonly TagTarget[], owned?: OwnedTargets): { tag: Tag; k: number }[] {
  return sortedTags(stored.tags)
    .map((tag) => ({ tag, k: bulkCount(stored, targets, tag.id, owned) }))
    .filter((o) => o.k > 0);
}

/**
 * COLL-027 (e), (l): add or remove one tag on many targets in one edit. Add: a target that has the tag is unchanged,
 * one at 20 tags is skipped (the rest still tagged), the tag is appended; typed text reuses a tag by key, else creates
 * it (COLL-021, COLL-022, the 200-tag limit). Remove: a target without it is unchanged; a target left with no tag loses
 * its assignments entry. When no target would change nothing is written and no tag is created (an error instead).
 */
export function bulkTag(
  stored: StoredTags,
  targets: readonly TagTarget[],
  mode: BulkMode,
  pick: BulkPick,
  now: string,
  random: RandomInt = cryptoRandomInt,
  taken: ReadonlySet<string> = new Set(),
  owned?: OwnedTargets,
): BulkEdit {
  const list = uniqueTargets(targets);
  let tag: Tag | null = 'id' in pick ? (stored.tags.find((t) => t.id === pick.id) ?? null) : findByKey(stored, tagKeyOf(pick.text));
  if ('id' in pick && !tag) return { ok: false, error: BULK_TAG_TEXT.gone };
  const has = (t: TagTarget) => !!tag && idsOn(stored, t, owned).includes(tag.id);

  if (mode === 'remove') {
    if (!tag) return { ok: false, error: BULK_TAG_TEXT.noneHas };
    const changed = list.filter(has);
    if (!changed.length) return { ok: false, error: BULK_TAG_TEXT.noneHas };
    const assignments = { ...stored.assignments };
    const written = takeOff(assignments, uniqueTargets(changed.flatMap((t) => sameTargets(t, owned))), tag.id);
    return { ok: true, mode, tag, created: false, changed, unchanged: list.filter((t) => !has(t)), skipped: [], written, tags: next(stored, now, { assignments }) };
  }

  const unchanged = list.filter(has);
  const rest = list.filter((t) => !has(t));
  const skipped = rest.filter((t) => idsOn(stored, t, owned).length >= LIMITS.maxTagsPerTarget);
  const changed = rest.filter((t) => !skipped.includes(t));
  if (!changed.length) {
    const error = !skipped.length ? BULK_TAG_TEXT.allHave : unchanged.length ? BULK_TAG_TEXT.hasOrFull : BULK_TAG_TEXT.allFull;
    return { ok: false, error };
  }
  let base = stored;
  let created = false;
  if (!tag) {
    const made = createTag(stored, 'text' in pick ? pick.text : '', false, now, random, taken);
    if (!made.ok) return made;
    base = made.tags;
    tag = made.tag;
    created = true;
  }
  const id = tag.id;
  const assignments = { ...base.assignments };
  for (const t of changed) assignments[t] = [...(assignments[t] ?? []), id];
  return { ok: true, mode, tag, created, changed, unchanged, skipped, written: changed, tags: next(base, now, { assignments }) };
}

/**
 * COLL-027 (g): Undo reverses exactly the targets the action changed, on the **current** record (later edits are kept):
 * an added tag comes off them (and a tag the action created is deleted if nothing else carries it); a removed tag goes
 * back on (a target that reached 20 tags meanwhile is left alone). A tag deleted meanwhile has nothing to undo: the
 * record comes back as it is (`tags === current`, so nothing is written).
 */
export function bulkUndo(current: StoredTags, done: BulkDone, now: string): TagEdit {
  const tag = current.tags.find((t) => t.id === done.tag.id);
  if (!tag) return { ok: true, tag: done.tag, tags: current };
  const id = tag.id;
  const assignments = { ...current.assignments };
  let touched = false;
  for (const t of done.written) {
    const cur = assignments[t] ?? [];
    if (done.mode === 'add') {
      if (!cur.includes(id)) continue;
      const kept = cur.filter((x) => x !== id);
      if (kept.length) assignments[t] = kept;
      else delete assignments[t];
      touched = true;
    } else if (!cur.includes(id) && cur.length < LIMITS.maxTagsPerTarget) {
      assignments[t] = [...cur, id];
      touched = true;
    }
  }
  const orphan = done.mode === 'add' && done.created && !Object.values(assignments).some((ids) => ids.includes(id));
  if (!touched && !orphan) return { ok: true, tag, tags: current };
  const after = next(current, now, { assignments });
  return orphan ? deleteTag(after, id, now) : { ok: true, tag, tags: after };
}

/**
 * COLL-027 (f): the copies whose Decks count the change alters: the owned entries on the written targets
 * that weren't excluded before and are after, or the reverse (`c'`), and their cards (`k'`). Zero for a tag that isn't
 * excluded.
 */
export function bulkFlagEffect(
  before: StoredTags,
  owned: OwnedTargets,
  done: BulkDone,
): TagUsage {
  if (!done.tag.excludeFromDecks) return { cards: 0, copies: 0 };
  const flagged = new Set(before.tags.filter((t) => t.excludeFromDecks).map((t) => t.id));
  const excluded = (tags: StoredTags, e: OwnedEntry) => tagIdsOn(tags, e.targets).some((x) => flagged.has(x));
  return usageSum([...entriesOn(owned, done.written)].filter((e) => excluded(before, e) !== excluded(done.tags, e)));
}

/** COLL-027 (f): the confirmation (COLL-127 (d) wording), or null when no Decks count changes (`c'` = 0). */
export function bulkConfirm(mode: BulkMode, effect: TagUsage): { body: string; confirm: string } | null {
  const ask = excludeConfirm(mode === 'add', effect);
  return ask && { body: ask.body, confirm: mode === 'add' ? BULK_TAG_TEXT.addTag : BULK_TAG_TEXT.removeTag };
}

/** COLL-027 (g): the success notice. */
export function bulkNotice(done: BulkDone): string {
  const label = done.tag.label;
  const a = cards(done.changed.length);
  const s = done.unchanged.length;
  const l = done.skipped.length;
  if (done.mode === 'remove') return `Tag “${label}” removed from ${a}.${s ? ` ${s.toLocaleString('en-US')} didn't have it.` : ''}`;
  return (
    `Tag “${label}” added to ${a}.` +
    (s ? ` ${s.toLocaleString('en-US')} already had it.` : '') +
    (l ? ` ${l.toLocaleString('en-US')} already ${l === 1 ? 'has' : 'have'} 20 tags.` : '')
  );
}
