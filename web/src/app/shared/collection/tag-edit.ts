import { LIMITS, type StoredCollection, type StoredTags, type Tag, type TagId, type TagTarget } from '../storage/records';
import { type RandomInt, cryptoRandomInt, newTagId } from '../storage/tag-id';

/**
 * SPEC-007 0.28 section O (H-1029; RJ 2026-12-09: "Bring the tag editor only to collection"): the pure rules of the
 * Collection tag editor. COLL-021 / COLL-022 name rules, COLL-023 rename, COLL-025 delete, COLL-026 assign, COLL-080 /
 * COLL-084 the exclude flag and its counts, COLL-126 / COLL-127 wording. No Angular and no storage here: every edit takes
 * a `StoredTags` and returns the next one (or an error), and the page writes it through `TagStore.save` (COLL-128 (a)).
 */

/** COLL-126 / COLL-127 / COLL-128 wording (*default, proposed*). */
export const TAG_TEXT = {
  title: 'Your tags',
  /** H-1037: the list's own heading, not a second "Your tags" (WCAG 2.4.6; wording *default, proposed*). */
  listHeading: 'Tags',
  button: 'Tags',
  empty: 'You have no tags yet.',
  newTag: 'New tag',
  nameLabel: 'Tag name',
  create: 'Create tag',
  excludeLabel: 'Exclude from decks',
  /** COLL-082 help text. */
  excludeHelp: "Cards with this tag stay in your collection but don't count as owned in your decks.",
  excludedMarker: 'Excluded from decks',
  needName: 'Enter a tag name.',
  tooLong: 'A tag name can be at most 40 characters.',
  /** COLL-022 "no control characters" has no wording in the spec (builder's text). */
  control: "A tag name can't contain control characters.",
  tooMany: 'You can have at most 200 tags.',
  /** COLL-127 (c) / AC 65: the 20-tag limit on a printing target (`p:<printingId>`). */
  perTarget: 'A printing can have at most 20 tags.',
  /** COLL-127 (c) / AC 65 (0.28.2): the same limit on the unassigned target (`u:<cardKey>`). */
  perTargetUnassigned: 'Copies with no printing chosen can have at most 20 tags.',
  noTags: 'No tags yet.',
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

/** COLL-126 (b): "`<c>` copies", "1 copy", "No copies". */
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

/** Tags in COLL-126 (b) order: by tag key, then id. */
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

/** COLL-128 (a): a new record with a new `updatedAt` (`schemaVersion` 3); the rest is shared, never mutated. */
function next(stored: StoredTags, now: string, patch: Partial<Pick<StoredTags, 'tags' | 'assignments'>>): StoredTags {
  return { schemaVersion: 3, updatedAt: now, tags: patch.tags ?? stored.tags, assignments: patch.assignments ?? stored.assignments };
}

/**
 * COLL-126 (a): create a tag in the Your tags dialog. A name whose key exists is **refused** (the error names the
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
 * COLL-126 (c) / COLL-023: rename keeps the id, the flag and the assignments. A key equal to **another** tag's key is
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

/** COLL-126 (d): set the "Exclude from decks" flag (COLL-080). */
export function setExclude(stored: StoredTags, id: TagId, on: boolean, now: string): TagEdit {
  const tag = stored.tags.find((t) => t.id === id);
  if (!tag) return { ok: false, error: TAG_TEXT.saveFailed };
  const changed: Tag = { ...tag, excludeFromDecks: on };
  return { ok: true, tag: changed, tags: next(stored, now, { tags: stored.tags.map((t) => (t.id === id ? changed : t)) }) };
}

/** COLL-126 (e) / COLL-025: removes the tag and every assignment of it, dormant ones included. */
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

/** COLL-127 (c) / AC 65: the 20-tag limit text for this target (`u:` copies with no printing chosen, else a printing). */
const perTargetError = (target: TagTarget) => (target.startsWith('u:') ? TAG_TEXT.perTargetUnassigned : TAG_TEXT.perTarget);

/** COLL-127 (c): put an existing tag on one target (a no-op error-free result when it is already there). */
export function assignTag(stored: StoredTags, target: TagTarget, id: TagId, now: string): TagEdit {
  const tag = stored.tags.find((t) => t.id === id);
  if (!tag) return { ok: false, error: TAG_TEXT.saveFailed };
  const cur = stored.assignments[target] ?? [];
  if (cur.includes(id)) return { ok: true, tag, tags: stored };
  if (cur.length >= LIMITS.maxTagsPerTarget) return { ok: false, error: perTargetError(target) };
  return { ok: true, tag, tags: next(stored, now, { assignments: { ...stored.assignments, [target]: [...cur, id] } }) };
}

/**
 * COLL-127 (c): the card dialog's "Add a tag" with typed text: an existing key is **reused** (never an error, COLL-021);
 * otherwise the tag is created (flag off) and put on the target in one step.
 */
export function addTagByLabel(
  stored: StoredTags,
  target: TagTarget,
  text: string,
  now: string,
  random: RandomInt = cryptoRandomInt,
  taken: ReadonlySet<string> = new Set(),
): TagEdit {
  const existing = findByKey(stored, tagKeyOf(text));
  if (existing) return assignTag(stored, target, existing.id, now);
  const err = labelError(text);
  if (err) return { ok: false, error: err };
  if ((stored.assignments[target] ?? []).length >= LIMITS.maxTagsPerTarget) return { ok: false, error: perTargetError(target) };
  const made = createTag(stored, text, false, now, random, taken);
  if (!made.ok) return made;
  return assignTag(made.tags, target, made.tag.id, now);
}

/** COLL-127 (b): take a tag off one target. */
export function unassignTag(stored: StoredTags, target: TagTarget, id: TagId, now: string): TagEdit {
  const tag = stored.tags.find((t) => t.id === id);
  if (!tag) return { ok: false, error: TAG_TEXT.saveFailed };
  const cur = stored.assignments[target] ?? [];
  if (!cur.includes(id)) return { ok: true, tag, tags: stored };
  const assignments = { ...stored.assignments };
  const kept = cur.filter((x) => x !== id);
  if (kept.length) assignments[target] = kept;
  else delete assignments[target];
  return { ok: true, tag, tags: next(stored, now, { assignments }) };
}

/** COLL-127 (b): the tags on one target, in tag-key order (ids of unknown tags are left out). */
export function tagsOn(stored: StoredTags, target: TagTarget): Tag[] {
  const ids = new Set(stored.assignments[target] ?? []);
  return sortedTags(stored.tags.filter((t) => ids.has(t.id)));
}

/** COLL-127 (c): the type-ahead options: tags not on the target whose key starts with the typed text's key. */
export function tagSuggestions(stored: StoredTags, target: TagTarget, text: string): Tag[] {
  const on = new Set(stored.assignments[target] ?? []);
  const q = tagKeyOf(text);
  return sortedTags(stored.tags.filter((t) => !on.has(t.id) && t.key.startsWith(q)));
}

// ---------------------------------------------------------------- counts

/** The owned entries by tag target: `p:<printingId>` (count ≥ 1) and `u:<cardKey>` (unassigned copies ≥ 1). */
export function ownedTargets(collection: StoredCollection | null): Map<TagTarget, { cardKey: string; count: number }> {
  const out = new Map<TagTarget, { cardKey: string; count: number }>();
  for (const [cardKey, rec] of Object.entries(collection?.cards ?? {})) {
    let assigned = 0;
    for (const [pid, n] of Object.entries(rec.byPrinting)) {
      if (n > 0) out.set(`p:${pid}`, { cardKey, count: n });
      assigned += Math.max(0, n);
    }
    const unassigned = rec.quantity - assigned;
    if (unassigned > 0) out.set(`u:${cardKey}`, { cardKey, count: unassigned });
  }
  return out;
}

export interface TagUsage {
  /** Distinct cards with an owned entry carrying the tag. */
  readonly cards: number;
  /** Σ counts of those entries (dormant assignments count 0, COLL-029). */
  readonly copies: number;
}

function usageOf(
  stored: StoredTags,
  owned: ReadonlyMap<TagTarget, { cardKey: string; count: number }>,
  id: TagId,
  onlyExcludedBy: boolean,
): TagUsage {
  const excluded = new Set(stored.tags.filter((t) => t.excludeFromDecks && t.id !== id).map((t) => t.id));
  const cards = new Set<string>();
  let copies = 0;
  for (const [target, ids] of Object.entries(stored.assignments)) {
    if (!ids.includes(id)) continue;
    const e = owned.get(target);
    if (!e) continue;
    if (onlyExcludedBy && ids.some((x) => excluded.has(x))) continue;
    cards.add(e.cardKey);
    copies += e.count;
  }
  return { cards: cards.size, copies };
}

/** COLL-126 (b) / (e): the owned cards and copies carrying the tag. */
export function tagUsage(stored: StoredTags, owned: ReadonlyMap<TagTarget, { cardKey: string; count: number }>, id: TagId): TagUsage {
  return usageOf(stored, owned, id, false);
}

/**
 * COLL-126 (d) / (e), COLL-084: the copies whose Decks count the tag's flag decides: entries carrying this tag and no
 * other excluded tag (`c'`), and their cards (`k`).
 */
export function flagEffect(stored: StoredTags, owned: ReadonlyMap<TagTarget, { cardKey: string; count: number }>, id: TagId): TagUsage {
  return usageOf(stored, owned, id, true);
}

/** COLL-126 (d): the confirmation body, or null when flipping changes no Decks count (it applies at once). */
export function excludeConfirm(on: boolean, effect: TagUsage): { body: string; confirm: string } | null {
  if (effect.copies < 1) return null;
  const what = `${plural(effect.copies, 'copy', 'copies')} of ${plural(effect.cards, 'card', 'cards')}`;
  return on
    ? { body: `${what} will no longer count in your decks.`, confirm: TAG_TEXT.turnOn }
    : { body: `${what} will count in your decks again.`, confirm: TAG_TEXT.turnOff };
}

/** COLL-126 (e): the delete confirmation's title, body and (excluded tag, x ≥ 1) note. */
export function deleteConfirm(tag: Tag, usage: TagUsage, effect: TagUsage): { title: string; body: string; note?: string } {
  const body =
    usage.copies === 0
      ? "It isn't on any card."
      : `It will be removed from ${plural(usage.cards, 'card', 'cards')} (${plural(usage.copies, 'copy', 'copies')}). Your cards stay in your collection.`;
  const x = tag.excludeFromDecks ? effect.copies : 0;
  return {
    title: `Delete the tag “${tag.label}”?`,
    body,
    ...(x >= 1 ? { note: `${plural(x, 'copy', 'copies')} will count in your decks again.` } : {}),
  };
}
