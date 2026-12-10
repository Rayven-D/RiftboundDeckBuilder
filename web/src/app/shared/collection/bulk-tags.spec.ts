import { describe, expect, it } from 'vitest';
import { LIMITS, type StoredTags, type Tag, type TagTarget } from '../storage/records';
import {
  BULK_TAG_TEXT,
  type BulkDone,
  bulkConfirm,
  bulkCount,
  bulkFlagEffect,
  bulkLine,
  bulkNotice,
  bulkOnLine,
  bulkOnOption,
  bulkPrimary,
  bulkRemoveOptions,
  bulkSuggestions,
  bulkTag,
  bulkTitle,
  bulkUndo,
  ownedTargets,
} from './tag-edit';

/**
 * SPEC-007 0.35 COLL-027 (H-1144): the pure bulk-tagging functions. Example data of ACs 84 to 87 (AC 54's): Main binder
 * holds `OGN-012` Ion Arc ×2 and Gust ×3; Master also has `OGN-012a` ×1.
 */
const NOW = '2026-12-10T12:00:00.000Z';
const LATER = '2026-12-10T12:00:05.000Z';
const P12 = 'p:OGN-012';
const P12A = 'p:OGN-012a';
const GUST = 'p:OGN-100';
const BOTH: TagTarget[] = [P12, GUST];

const owned = ownedTargets({
  schemaVersion: 3,
  updatedAt: NOW,
  cards: {
    'ion arc': { quantity: 3, byPrinting: { 'OGN-012': 2, 'OGN-012a': 1 } },
    gust: { quantity: 3, byPrinting: { 'OGN-100': 3 } },
  },
} as never);

const tag = (id: string, label: string, excludeFromDecks = false): Tag => ({
  id,
  label,
  key: label.toLowerCase(),
  colour: null,
  excludeFromDecks,
  createdAt: '2026-12-01T00:00:00.000Z',
});
const record = (tags: Tag[], assignments: Record<string, string[]> = {}): StoredTags => ({
  schemaVersion: 3,
  updatedAt: '2026-12-01T00:00:00.000Z',
  tags,
  assignments,
});
const EMPTY = record([]);
const fixed = () => 0;
const ok = (r: ReturnType<typeof bulkTag>): BulkDone => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
/** 20 filler tags on one target. */
const full = (prefix: string) => Array.from({ length: LIMITS.maxTagsPerTarget }, (_, i) => tag(`t_${prefix}${String(i).padStart(4, '0')}`, `${prefix}${i}`));

describe('SPEC-007 COLL-027 bulk tagging: wording (d), (g)', () => {
  it('COLL-027 (d) AC 84: the title, the line, the primary and the pick lines, with "1 card" / "1 copy" singulars', () => {
    expect(bulkTitle(2)).toBe('Tags for 2 cards');
    expect(bulkTitle(1)).toBe('Tags for 1 card');
    expect(bulkLine(2, 5)).toBe("2 cards, 5 copies selected. A tag goes on each printing you selected, not on the card's other printings.");
    expect(bulkLine(1, 1)).toBe("1 card, 1 copy selected. A tag goes on each printing you selected, not on the card's other printings.");
    expect([bulkPrimary('add', 2), bulkPrimary('add', 1), bulkPrimary('remove', 2)]).toEqual(['Add to 2 cards', 'Add to 1 card', 'Remove from 2 cards']);
    expect(bulkOnLine(0, 2)).toBe('On 0 of 2 selected cards.');
    expect(bulkOnOption(1, 2)).toBe('on 1 of 2 cards');
    expect(BULK_TAG_TEXT).toMatchObject({
      action: 'Tags…',
      pickTag: 'Pick a tag.',
      allHave: 'All selected cards already have this tag.',
      noneHas: 'None of the selected cards has a tag.',
      allFull: 'Every selected card already has 20 tags.',
      gone: 'That tag no longer exists.',
    });
  });
});

describe('SPEC-007 COLL-027 (e), (l) bulkTag', () => {
  it('COLL-027 AC 84: adding a new tag creates it (t_ id, flag off, no colour) and assigns only the two selected targets, one record', () => {
    const r = ok(bulkTag(EMPTY, BOTH, 'add', { text: '  trade   bait ' }, NOW, fixed));
    expect(r.created).toBe(true);
    expect(r.tag).toMatchObject({ label: 'trade bait', key: 'trade bait', colour: null, excludeFromDecks: false, createdAt: NOW });
    expect(r.tag.id).toMatch(/^t_[0-9A-Za-z]{6}$/);
    expect(r.tags.schemaVersion).toBe(3);
    expect(r.tags.updatedAt).toBe(NOW);
    expect(r.tags.assignments).toEqual({ [P12]: [r.tag.id], [GUST]: [r.tag.id] });
    // COLL-020: a tag is per printing: OGN-012a is untouched.
    expect(r.tags.assignments[P12A]).toBeUndefined();
    expect([r.changed, r.unchanged, r.skipped]).toEqual([BOTH, [], []]);
    expect(bulkNotice(r)).toBe('Tag “trade bait” added to 2 cards.');
  });

  it('COLL-027 (d): typed text equal to an existing key reuses that tag (COLL-021), never a second tag', () => {
    const s = record([tag('t_staple', 'Staples')]);
    const r = ok(bulkTag(s, BOTH, 'add', { text: 'STAPLES' }, NOW, fixed));
    expect([r.created, r.tag.id, r.tags.tags.length]).toEqual([false, 't_staple', 1]);
  });

  it('COLL-027 (e): a new tag name over a limit is refused with the COLL-127 (a) error, nothing created', () => {
    expect(bulkTag(EMPTY, BOTH, 'add', { text: 'x'.repeat(41) }, NOW, fixed)).toEqual({ ok: false, error: 'A tag name can be at most 40 characters.' });
    const many = record(Array.from({ length: LIMITS.maxTags }, (_, i) => tag(`t_m${String(i).padStart(5, '0')}`, `m${i}`)));
    expect(bulkTag(many, BOTH, 'add', { text: 'one more' }, NOW, fixed)).toEqual({ ok: false, error: 'You can have at most 200 tags.' });
  });

  it('COLL-027 AC 85: remove takes the tag off the targets that have it; a target left with no tag loses its entry', () => {
    const s = record([tag('t_staple', 'Staples'), tag('t_trade', 'Trade bait')], { [P12]: ['t_staple', 't_trade'], [GUST]: ['t_staple'] });
    expect(bulkRemoveOptions(s, BOTH).map((o) => [o.tag.label, o.k])).toEqual([
      ['Staples', 2],
      ['Trade bait', 1],
    ]);
    const r = ok(bulkTag(s, BOTH, 'remove', { id: 't_trade' }, NOW));
    expect(r.tags.assignments).toEqual({ [P12]: ['t_staple'], [GUST]: ['t_staple'] });
    expect([r.changed, r.unchanged]).toEqual([[P12], [GUST]]);
    expect(bulkNotice(r)).toBe('Tag “Trade bait” removed from 1 card. 1 didn\'t have it.');
    const all = ok(bulkTag(r.tags, BOTH, 'remove', { id: 't_staple' }, NOW));
    expect(all.tags.assignments).toEqual({});
  });

  it('COLL-027 AC 85: Add with a tag every target has: k = n and nothing to write ("All selected cards already have this tag.")', () => {
    const s = record([tag('t_staple', 'Staples')], { [P12]: ['t_staple'], [GUST]: ['t_staple'] });
    expect(bulkCount(s, BOTH, 't_staple')).toBe(2);
    expect(bulkTag(s, BOTH, 'add', { id: 't_staple' }, NOW)).toEqual({ ok: false, error: BULK_TAG_TEXT.allHave });
    // Remove with no tag on any selected target.
    expect(bulkRemoveOptions(EMPTY, BOTH)).toEqual([]);
  });

  it('COLL-027 AC 85: with OGN-012a selected too it is its own target; u:<cardKey> is its own target', () => {
    const r = ok(bulkTag(EMPTY, [P12, P12A, 'u:ion arc'], 'add', { text: 'Mine' }, NOW, fixed));
    expect(Object.keys(r.tags.assignments).sort()).toEqual([P12, P12A, 'u:ion arc'].sort());
  });

  it('COLL-027 AC 86: a target at 20 tags is skipped and the rest tagged; the notice says "1 already has 20 tags."', () => {
    const fill = full('f');
    const s = record([...fill, tag('t_sell00', 'Sell'), tag('t_a00000', 'A'), tag('t_b00000', 'B')], {
      [GUST]: fill.map((t) => t.id),
      [P12]: ['t_a00000', 't_b00000'],
    });
    const r = ok(bulkTag(s, BOTH, 'add', { id: 't_sell00' }, NOW));
    expect([r.changed, r.skipped]).toEqual([[P12], [GUST]]);
    expect(r.tags.assignments[GUST]).toHaveLength(20);
    expect(bulkNotice(r)).toBe('Tag “Sell” added to 1 card. 1 already has 20 tags.');
    expect(bulkNotice({ ...r, skipped: [GUST, P12A], unchanged: ['p:x'] })).toBe('Tag “Sell” added to 1 card. 1 already had it. 2 already have 20 tags.');
  });

  it('COLL-027 AC 86: every target at 20 tags: nothing written, no tag created, "Every selected card already has 20 tags."', () => {
    const fill = full('f');
    const s = record([...fill, tag('t_sell00', 'Sell')], { [GUST]: fill.map((t) => t.id), [P12]: fill.map((t) => t.id) });
    expect(bulkTag(s, BOTH, 'add', { id: 't_sell00' }, NOW)).toEqual({ ok: false, error: BULK_TAG_TEXT.allFull });
    expect(bulkTag(s, BOTH, 'add', { text: 'brand new' }, NOW, fixed)).toEqual({ ok: false, error: BULK_TAG_TEXT.allFull });
  });

  it('COLL-027 (e) / AC 86 mixed case: one target has Sell, the other is at 20 tags: nothing written, "Every selected card already has this tag or has 20 tags."', () => {
    const fill = full('f');
    const s = record([...fill, tag('t_sell00', 'Sell')], { [GUST]: fill.map((t) => t.id), [P12]: ['t_sell00'] });
    expect(BULK_TAG_TEXT.hasOrFull).toBe('Every selected card already has this tag or has 20 tags.');
    expect(bulkTag(s, BOTH, 'add', { id: 't_sell00' }, NOW)).toEqual({ ok: false, error: BULK_TAG_TEXT.hasOrFull });
    expect(bulkTag(s, BOTH, 'add', { text: 'sell' }, NOW, fixed)).toEqual({ ok: false, error: BULK_TAG_TEXT.hasOrFull });
  });

  it('COLL-027 (i): a picked tag deleted elsewhere: "That tag no longer exists."', () => {
    expect(bulkTag(EMPTY, BOTH, 'add', { id: 't_gone00' }, NOW)).toEqual({ ok: false, error: BULK_TAG_TEXT.gone });
    expect(bulkTag(EMPTY, BOTH, 'remove', { id: 't_gone00' }, NOW)).toEqual({ ok: false, error: BULK_TAG_TEXT.gone });
  });

  it('COLL-027 (d): Add suggests all tags by key prefix (even ones every target has)', () => {
    const s = record([tag('t_staple', 'Staples'), tag('t_sell00', 'Sell'), tag('t_trade', 'Trade')], { [P12]: ['t_staple'], [GUST]: ['t_staple'] });
    expect(bulkSuggestions(s, 's').map((t) => t.label)).toEqual(['Sell', 'Staples']);
  });
});

describe('SPEC-007 COLL-027 (f) the exclude-flag confirmation', () => {
  it('COLL-027 AC 87: adding excluded Sell to OGN-012 (2 copies) and Gust (has it): "2 copies of 1 card will no longer count in your decks." · Add tag', () => {
    const s = record([tag('t_sell00', 'Sell', true)], { [GUST]: ['t_sell00'] });
    const r = ok(bulkTag(s, BOTH, 'add', { id: 't_sell00' }, NOW));
    expect(bulkConfirm('add', bulkFlagEffect(s, owned, r))).toEqual({ body: '2 copies of 1 card will no longer count in your decks.', confirm: 'Add tag' });
    expect(bulkNotice(r)).toBe('Tag “Sell” added to 1 card. 1 already had it.');
  });

  it('COLL-027 AC 87: removing excluded Sell from Gust alone: "3 copies of 1 card will count in your decks again." · Remove tag', () => {
    const s = record([tag('t_sell00', 'Sell', true)], { [GUST]: ['t_sell00'] });
    const r = ok(bulkTag(s, [GUST], 'remove', { id: 't_sell00' }, NOW));
    expect(bulkConfirm('remove', bulkFlagEffect(s, owned, r))).toEqual({ body: '3 copies of 1 card will count in your decks again.', confirm: 'Remove tag' });
  });

  it('COLL-027 (f): no confirmation for a tag that is not excluded, or when every changed target has another excluded tag', () => {
    const s = record([tag('t_sell00', 'Sell'), tag('t_x00000', 'X', true), tag('t_y00000', 'Y', true)], { [P12]: ['t_x00000'], [GUST]: ['t_x00000'] });
    const plain = ok(bulkTag(s, BOTH, 'add', { id: 't_sell00' }, NOW));
    expect(bulkConfirm('add', bulkFlagEffect(s, owned, plain))).toBeNull();
    const covered = ok(bulkTag(s, BOTH, 'add', { id: 't_y00000' }, NOW));
    expect(bulkConfirm('add', bulkFlagEffect(s, owned, covered))).toBeNull();
  });
});

describe('SPEC-007 COLL-027 (g) Undo', () => {
  it('COLL-027 AC 84: Undo of an add that created the tag removes both assignments and the tag, in one record', () => {
    const r = ok(bulkTag(EMPTY, BOTH, 'add', { text: 'trade bait' }, NOW, fixed));
    const u = bulkUndo(r.tags, r, LATER);
    if (!u.ok) throw new Error(u.error);
    expect(u.tags).toMatchObject({ schemaVersion: 3, updatedAt: LATER, tags: [], assignments: {} });
  });

  it('COLL-027 (g): Undo keeps a created tag that something else now carries, and keeps later edits', () => {
    const r = ok(bulkTag(EMPTY, BOTH, 'add', { text: 'trade bait' }, NOW, fixed));
    // Later, in another tab: the tag goes on OGN-012a too, and another tag appears.
    const later: StoredTags = {
      ...r.tags,
      tags: [...r.tags.tags, tag('t_other0', 'Other')],
      assignments: { ...r.tags.assignments, [P12A]: [r.tag.id], [GUST]: [r.tag.id, 't_other0'] },
    };
    const u = bulkUndo(later, r, LATER);
    if (!u.ok) throw new Error(u.error);
    expect(u.tags.tags.map((t) => t.label)).toEqual(['trade bait', 'Other']);
    expect(u.tags.assignments).toEqual({ [P12A]: [r.tag.id], [GUST]: ['t_other0'] });
  });

  it('COLL-027 AC 85: Undo of a remove puts the tag back on exactly the changed target', () => {
    const s = record([tag('t_staple', 'Staples'), tag('t_trade', 'Trade bait')], { [P12]: ['t_staple', 't_trade'], [GUST]: ['t_staple'] });
    const r = ok(bulkTag(s, BOTH, 'remove', { id: 't_trade' }, NOW));
    const u = bulkUndo(r.tags, r, LATER);
    if (!u.ok) throw new Error(u.error);
    expect(u.tags.assignments).toEqual({ [P12]: ['t_staple', 't_trade'], [GUST]: ['t_staple'] });
  });

  it('COLL-027 (g): Undo of an existing tag never deletes it; a tag deleted meanwhile has nothing to undo (same record, no write)', () => {
    const s = record([tag('t_staple', 'Staples')]);
    const r = ok(bulkTag(s, BOTH, 'add', { id: 't_staple' }, NOW));
    const u = bulkUndo(r.tags, r, LATER);
    if (!u.ok) throw new Error(u.error);
    expect([u.tags.tags.length, u.tags.assignments]).toEqual([1, {}]);
    const gone = record([]);
    const v = bulkUndo(gone, r, LATER);
    expect(v.ok && v.tags).toBe(gone);
  });
});
