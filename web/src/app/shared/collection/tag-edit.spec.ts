import { describe, expect, it } from 'vitest';
import { deckOwnership } from '../../core/decks';
import { ION, ION_CATALOG, NO_TAGS, ownedIon } from '../deck-detail/copies-fixtures';
import { LIMITS, type StoredCollection, type StoredTags, type Tag } from '../storage/records';
import {
  TAG_TEXT,
  addTagByLabel,
  assignTag,
  copiesText,
  createTag,
  deleteConfirm,
  deleteTag,
  excludeConfirm,
  flagEffect,
  labelError,
  normalizeTagLabel,
  ownedTargets,
  renameTag,
  setExclude,
  sortedTags,
  tagKeyOf,
  tagSuggestions,
  tagUsage,
  tagsOn,
  unassignTag,
} from './tag-edit';

/**
 * SPEC-007 0.28 section P (H-1029): the pure rules of the Collection tag editor. Example data of ACs 62 to 72: Ion Arc
 * `OGN-012` ×2 and `OGN-012a` ×1, Kai'Sa `OGN-007` ×1.
 */
const NOW = '2026-12-09T12:00:00.000Z';
const KAISA = 'kai sa';
const P12 = 'p:OGN-012';
const P12A = 'p:OGN-012a';
const P07 = 'p:OGN-007';

const collection: StoredCollection = {
  ...ownedIon(3),
  cards: { ...ownedIon(3).cards, [KAISA]: { quantity: 1, byPrinting: { 'OGN-007': 1 } } },
};
const owned = ownedTargets(collection);

const tag = (id: string, label: string, excludeFromDecks = false): Tag => ({
  id,
  label,
  key: tagKeyOf(label),
  colour: null,
  excludeFromDecks,
  createdAt: '2026-12-01T00:00:00.000Z',
});
const withTags = (tags: Tag[], assignments: StoredTags['assignments'] = {}): StoredTags => ({
  schemaVersion: 3,
  updatedAt: '2026-12-01T00:00:00.000Z',
  tags,
  assignments,
});
/** A deterministic id source: always "A", then "B"… (base 62 digits). */
const seqRandom = () => {
  let n = 10;
  return () => n++ % 62;
};

describe('COLL-021 / COLL-022 name rules (H-1029)', () => {
  it('COLL-021: trims, collapses internal whitespace, NFC; the key is case-insensitive', () => {
    expect(normalizeTagLabel('  Trade   Binder ')).toBe('Trade Binder');
    expect(normalizeTagLabel('Café')).toBe('Café');
    expect(tagKeyOf('  TRADE binder')).toBe('trade binder');
  });

  it('COLL-022: 1 to 40 characters, no control characters', () => {
    expect(labelError('   ')).toBe(TAG_TEXT.needName);
    expect(labelError('x'.repeat(40))).toBeNull();
    expect(labelError('x'.repeat(41))).toBe(TAG_TEXT.tooLong);
    expect(labelError('a\u0007b')).toBe(TAG_TEXT.control);
    // Characters, not UTF-16 units: 40 emoji fit.
    expect(labelError('🃏'.repeat(40))).toBeNull();
  });
});

describe('COLL-127 the Your tags dialog edits (H-1029)', () => {
  it('AC 63: Create "  Trade   Binder " stores "Trade Binder" with a t_ id, flag off, no colour, a new updatedAt', () => {
    const r = createTag(NO_TAGS, '  Trade   Binder ', false, NOW, seqRandom());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tag).toEqual({ id: 't_ABCDEF', label: 'Trade Binder', key: 'trade binder', colour: null, excludeFromDecks: false, createdAt: NOW });
    expect(r.tag.id).toMatch(/^t_[0-9A-Za-z]{6}$/);
    expect(r.tags).toEqual({ schemaVersion: 3, updatedAt: NOW, tags: [r.tag], assignments: {} });
    // COLL-127 (b): a new tag is on no card: "No copies".
    expect(copiesText(tagUsage(r.tags, owned, r.tag.id).copies)).toBe('No copies');
  });

  it('AC 63: a case-insensitive duplicate is refused naming the existing label; empty and 41 characters are refused', () => {
    const stored = withTags([tag('t_trade1', 'Trade Binder')]);
    expect(createTag(stored, 'trade binder', false, NOW)).toEqual({ ok: false, error: 'You already have a tag called “Trade Binder”.' });
    expect(createTag(stored, '', false, NOW)).toEqual({ ok: false, error: 'Enter a tag name.' });
    expect(createTag(stored, 'x'.repeat(41), false, NOW)).toEqual({ ok: false, error: 'A tag name can be at most 40 characters.' });
  });

  it('COLL-022: at most 200 tags', () => {
    const full = withTags(Array.from({ length: LIMITS.maxTags }, (_, i) => tag(`t_${String(i).padStart(6, '0')}`, `Tag ${i}`)));
    expect(createTag(full, 'One more', false, NOW)).toEqual({ ok: false, error: 'You can have at most 200 tags.' });
  });

  it('SYNC-016: a new id never reuses a live id or a tombstone id', () => {
    const stored = withTags([tag('t_ABCDEF', 'One')]);
    const r = createTag(stored, 'Two', false, NOW, seqRandom(), new Set(['t_GHIJKL']));
    expect(r.ok && r.tag.id).toBe('t_MNOPQR');
  });

  it('AC 66 / COLL-023: rename keeps the id, flag and assignments; another tag’s key is refused; own case change is allowed', () => {
    const stored = withTags([tag('t_trade1', 'Trade Binder', true), tag('t_wish01', 'Wishlist keeps')], { [P12]: ['t_trade1'] });
    const r = renameTag(stored, 't_trade1', 'Binder A', NOW);
    expect(r.ok && r.tags.tags[0]).toEqual({ ...stored.tags[0], label: 'Binder A', key: 'binder a' });
    expect(r.ok && r.tags.assignments).toEqual({ [P12]: ['t_trade1'] });
    expect(renameTag(stored, 't_trade1', 'wishlist keeps', NOW)).toEqual({ ok: false, error: 'You already have a tag called “Wishlist keeps”.' });
    const own = renameTag(stored, 't_trade1', 'trade   BINDER', NOW);
    expect(own.ok && own.tag.label).toBe('trade BINDER');
  });

  it('AC 67 / COLL-084: the flip asks only when it changes a Decks count; the wording names copies and cards', () => {
    const stored = withTags([tag('t_bind01', 'Binder A'), tag('t_none01', 'Unused')], { [P12]: ['t_bind01'] });
    const effect = flagEffect(stored, owned, 't_bind01');
    expect(effect).toEqual({ cards: 1, copies: 2 });
    expect(excludeConfirm(true, effect)).toEqual({ body: '2 copies of 1 card will no longer count in your decks.', confirm: 'Turn on' });
    expect(excludeConfirm(false, effect)).toEqual({ body: '2 copies of 1 card will count in your decks again.', confirm: 'Turn off' });
    // A tag on no copy flips with no question.
    expect(excludeConfirm(true, flagEffect(stored, owned, 't_none01'))).toBeNull();
    // An entry another excluded tag already excludes does not change.
    const both = withTags([tag('t_bind01', 'Binder A'), tag('t_coll01', 'Collector', true)], { [P12]: ['t_bind01', 't_coll01'] });
    expect(excludeConfirm(true, flagEffect(both, owned, 't_bind01'))).toBeNull();
  });

  it('AC 67 / COLL-129 (b): after Turn on, deckOwnership() shows ownedExcluded 2 for Ion Arc with no re-import', () => {
    const before = withTags([tag('t_bind01', 'Binder A')], { [P12]: ['t_bind01'] });
    const input = { collection: ownedIon(3), printingCodes: { schemaVersion: 1 as const, updatedAt: '', codes: {} }, catalog: ION_CATALOG };
    expect(deckOwnership({ ...input, tags: before }, ION).ownedExcluded).toBe(0);
    const r = setExclude(before, 't_bind01', true, NOW);
    expect(r.ok && r.tags.updatedAt).toBe(NOW);
    if (!r.ok) return;
    const after = deckOwnership({ ...input, tags: r.tags }, ION);
    expect(after.ownedExcluded).toBe(2);
    expect(after.ownedForDecks).toBe(1);
  });

  it('AC 68 / COLL-025: delete removes the tag and every assignment (dormant too), quantities untouched; the confirmation text', () => {
    const stored = withTags([tag('t_bind01', 'Binder A', true), tag('t_wish01', 'Wishlist keeps')], {
      [P12]: ['t_bind01', 't_wish01'],
      'p:never-owned': ['t_bind01'],
    });
    const q = deleteConfirm(stored.tags[0], tagUsage(stored, owned, 't_bind01'), flagEffect(stored, owned, 't_bind01'));
    expect(q).toEqual({
      title: 'Delete the tag “Binder A”?',
      body: 'It will be removed from 1 card (2 copies). Your cards stay in your collection.',
      note: '2 copies will count in your decks again.',
    });
    const r = deleteTag(stored, 't_bind01', NOW);
    expect(r.ok && r.tags).toEqual({ schemaVersion: 3, updatedAt: NOW, tags: [stored.tags[1]], assignments: { [P12]: ['t_wish01'] } });
  });

  it('COLL-127 (e): a tag on no card, and singular wording', () => {
    const stored = withTags([tag('t_none01', 'Unused'), tag('t_kai001', 'Kai')], { [P07]: ['t_kai001'] });
    expect(deleteConfirm(stored.tags[0], tagUsage(stored, owned, 't_none01'), flagEffect(stored, owned, 't_none01')).body).toBe("It isn't on any card.");
    expect(deleteConfirm(stored.tags[1], tagUsage(stored, owned, 't_kai001'), flagEffect(stored, owned, 't_kai001')).body).toBe(
      'It will be removed from 1 card (1 copy). Your cards stay in your collection.',
    );
  });

  it('COLL-127 (b): rows sorted by key then id; "<c> copies" counts owned entries only (dormant = 0)', () => {
    const stored = withTags([tag('t_b', 'beta'), tag('t_a2', 'Alpha'), tag('t_a1', 'alpha')], { [P12]: ['t_b'], [P12A]: ['t_b'], 'p:gone': ['t_a1'] });
    expect(sortedTags(stored.tags).map((t) => t.id)).toEqual(['t_a1', 't_a2', 't_b']);
    expect(copiesText(tagUsage(stored, owned, 't_b').copies)).toBe('3 copies');
    expect(tagUsage(stored, owned, 't_b').cards).toBe(1);
    expect(copiesText(tagUsage(stored, owned, 't_a1').copies)).toBe('No copies');
    expect(copiesText(1)).toBe('1 copy');
  });
});

describe('COLL-128 the card dialog Tags section edits (H-1029)', () => {
  it('COLL-026 / AC 64: assign to p:<OGN-012> only; the other printing has no tags; unassign leaves the collection alone', () => {
    const stored = withTags([tag('t_trade1', 'Trade Binder')]);
    expect(tagSuggestions(stored, P12, 'tra').map((t) => t.label)).toEqual(['Trade Binder']);
    const r = assignTag(stored, P12, 't_trade1', NOW);
    expect(r.ok && r.tags.assignments).toEqual({ [P12]: ['t_trade1'] });
    if (!r.ok) return;
    expect(tagsOn(r.tags, P12).map((t) => t.label)).toEqual(['Trade Binder']);
    expect(tagsOn(r.tags, P12A)).toEqual([]);
    // Already on the target: no longer suggested.
    expect(tagSuggestions(r.tags, P12, 'tra')).toEqual([]);
    const off = unassignTag(r.tags, P12, 't_trade1', NOW);
    expect(off.ok && off.tags.assignments).toEqual({});
  });

  it('COLL-026 / AC 65: typed text that matches no tag creates it (flag off) and puts it on the target; the same key typed again is reused', () => {
    const r = addTagByLabel(NO_TAGS, P07, 'Wishlist keeps', NOW, seqRandom());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tag).toMatchObject({ label: 'Wishlist keeps', excludeFromDecks: false, colour: null });
    expect(r.tags.assignments).toEqual({ [P07]: [r.tag.id] });
    const again = addTagByLabel(r.tags, P12A, 'wishlist KEEPS', NOW);
    expect(again.ok && again.tag.id).toBe(r.tag.id);
    expect(again.ok && again.tags.tags).toHaveLength(1);
    expect(again.ok && again.tags.assignments).toEqual({ [P07]: [r.tag.id], [P12A]: [r.tag.id] });
  });

  it('COLL-026: the type-ahead suggests existing tags by tag-key prefix (case and spaces folded), not by a word inside', () => {
    const stored = withTags([tag('t_trade1', 'Trade Binder'), tag('t_coll01', 'Collector'), tag('t_bind01', 'Binder two')]);
    expect(tagSuggestions(stored, P12, 'TRA').map((t) => t.label)).toEqual(['Trade Binder']);
    expect(tagSuggestions(stored, P12, 'trade   b').map((t) => t.label)).toEqual(['Trade Binder']);
    // "binder" is inside "trade binder" but only "binder two" starts with it.
    expect(tagSuggestions(stored, P12, 'binder').map((t) => t.label)).toEqual(['Binder two']);
    expect(tagSuggestions(stored, P12, 'zz')).toEqual([]);
    // Empty text lists every tag not yet on the entry, sorted by key.
    expect(tagSuggestions(stored, P12, '').map((t) => t.label)).toEqual(['Binder two', 'Collector', 'Trade Binder']);
  });

  it('AC 65 / COLL-022: a 21st tag on one printing is refused and nothing changes (existing or new)', () => {
    const tags = Array.from({ length: 21 }, (_, i) => tag(`t_${String(i).padStart(6, '0')}`, `Tag ${i}`));
    const stored = withTags(tags, { [P12]: tags.slice(0, 20).map((t) => t.id) });
    expect(assignTag(stored, P12, tags[20].id, NOW)).toEqual({ ok: false, error: 'A printing can have at most 20 tags.' });
    expect(addTagByLabel(stored, P12, 'Brand new', NOW)).toEqual({ ok: false, error: 'A printing can have at most 20 tags.' });
  });

  it('COLL-128 (c) / AC 65: a 21st tag on the unassigned entry u:gust is refused with "Copies with no printing chosen can have at most 20 tags." and nothing changes', () => {
    const tags = Array.from({ length: 21 }, (_, i) => tag(`t_${String(i).padStart(6, '0')}`, `Tag ${i}`));
    const stored = withTags(tags, { 'u:gust': tags.slice(0, 20).map((t) => t.id) });
    const text = 'Copies with no printing chosen can have at most 20 tags.';
    expect(assignTag(stored, 'u:gust', tags[20].id, NOW)).toEqual({ ok: false, error: text });
    expect(addTagByLabel(stored, 'u:gust', 'Brand new', NOW)).toEqual({ ok: false, error: text });
    expect(stored.assignments['u:gust']).toHaveLength(20);
    expect(stored.tags).toHaveLength(21);
    // A printing target keeps its own text.
    const onPrinting = withTags(tags, { [P12]: tags.slice(0, 20).map((t) => t.id) });
    expect(assignTag(onPrinting, P12, tags[20].id, NOW)).toEqual({ ok: false, error: 'A printing can have at most 20 tags.' });
  });

  it('COLL-019 / COLL-020: unassigned copies are their own target (u:<cardKey>)', () => {
    const c: StoredCollection = { ...collection, cards: { ...collection.cards, [ION]: { quantity: 5, byPrinting: { 'OGN-012': 2, 'OGN-012a': 1 } } } };
    const t = ownedTargets(c);
    expect(t.get(`u:${ION}`)).toEqual({ cardKey: ION, count: 2 });
    expect(t.get(P12)).toEqual({ cardKey: ION, count: 2 });
  });
});
