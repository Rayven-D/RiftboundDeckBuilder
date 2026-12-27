/** SPEC-022 SYM-001 to SYM-009, SYM-043 (H-1791): card text as pieces, on real cards from `data/cards.json`. */
import committedSnapshot from '../../../../../data/cards.json';
import type { CardSnapshotFile } from '../../core/cards/card-snapshot';
import { buildReminderIndex } from '../../core/cards/keywords';
import { type CardSymbol, type CardTextPiece, type TagPiece, cardTextPieces } from './card-text-pieces';

const live = committedSnapshot as unknown as CardSnapshotFile;
const piecesOf = (name: string) => {
  const card = live.cards.find((c) => c.name === name)!;
  return cardTextPieces(card.text, card.domains);
};
const isTag = (p: CardTextPiece): p is TagPiece => p.kind === 'tag';
const words = (symbols: readonly CardSymbol[]) => symbols.map((s) => s.word).join(', ');
/** One line per piece that is not text: `Label (costs) > >>` for a tag, the hidden words for symbols. */
const brief = (pieces: readonly CardTextPiece[]) =>
  pieces
    .filter((p) => p.kind !== 'text')
    .map((p) =>
      isTag(p) ? [p.label, p.costs.length ? `(${words(p.costs)})` : '', p.point ? '>' : '', p.joined ? '>>' : ''].filter(Boolean).join(' ') : words(p.symbols),
    );

describe('SPEC-022 card text pieces (H-1791)', () => {
  it('A1 / SYM-005 / SYM-006: Honeyfruit: Level 6 and Reaction pointed and joined, the costs outside Add', () => {
    const pieces = piecesOf('Honeyfruit');
    expect(brief(pieces)).toEqual([
      'Reaction >',
      'exhaust',
      'Add',
      '1 Power of any domain',
      'Level 6 > >>',
      'Reaction >',
      'exhaust',
      'Add',
      '1 energy, 1 Power of any domain',
    ]);
    expect(pieces.filter(isTag).map((t) => t.after)).toEqual([false, false, false, true, false]);
  });

  it('A2 / SYM-004 / SYM-005: Danger Zone (two domains): both costs inside Repeat, [C] is any rune', () => {
    const repeat = piecesOf('Danger Zone').filter(isTag)[1];
    expect(repeat.label).toBe('Repeat');
    expect(repeat.costs.map((c) => c.draw)).toEqual([1, 'any']);
  });

  it('A3 / SYM-006: Baccai Witherclaw: first costs inside Empower, the reminder outside, Empowered joined to Deathknell', () => {
    const cost = '1 energy, 1 Power of any domain, 1 Power of any domain';
    expect(brief(piecesOf('Baccai Witherclaw'))).toEqual([`Empower (${cost})`, cost, 'Empowered >', 'Might', 'Empowered > >>', 'Deathknell >']);
  });

  it('A5 / SYM-003: Twisted Fate, Gambler: the three bullets are Fury, Mind and Order Power', () => {
    expect(brief(piecesOf('Twisted Fate, Gambler')).filter((w) => /^1 \w+ Power$/.test(w))).toEqual(['1 Fury Power', '1 Mind Power', '1 Order Power']);
  });

  it('A6 / SYM-005: other costs: after a dash or Add outside the tag, Blood Rush Repeat inside; Assault 2 is one tag', () => {
    expect(brief(piecesOf('Blade of the Exile'))).toEqual(['Equip', '1 Power of any domain']);
    expect(brief(piecesOf('Jhin, Murderous Artist')).join(' | ')).toContain('Add | 1 energy, 1 Power of any domain');
    expect(brief(piecesOf('Blood Rush'))).toEqual(['Action', 'Repeat (1 energy)', 'Assault 2', 'Might']);
  });

  it('A7 / SYM-003: [T] and [E] are both exhaust, [S] and [M] both Might', () => {
    expect(brief(piecesOf('Lee Sin, Ascetic'))).toEqual(expect.arrayContaining(['exhaust', 'Might']));
    expect(brief(piecesOf('Baited Hook'))).toContain('exhaust');
    expect(brief(piecesOf('Arise!'))).toContain('Might');
  });

  it('A8 / SYM-002 / SYM-008: unknown tokens and a stray mark stay as typed; a new word is a tag', () => {
    const pieces = cardTextPieces('[Q] [a] [>] [Newword]', ['fury']);
    expect(pieces.map((p) => p.kind)).toEqual(['text', 'tag']);
    expect(pieces[0].raw).toBe('[Q] [a] [>] ');
    expect(brief(pieces)).toEqual(['Newword']);
  });

  it('SYM-006: [>>] with no tag after it, or with no pointed tag before it, stays as text', () => {
    expect(cardTextPieces('[Level 6][>] [>>] Draw 1.', null).map((p) => p.raw)).toEqual(['[Level 6][>]', ' [>>] Draw 1.']);
    expect(cardTextPieces('[Level 6][>>][Reaction]', null).map((p) => p.raw)).toEqual(['[Level 6]', '[>>]', '[Reaction]']);
  });

  it('SYM-005: at most one space before a cost, and never across a line break; an unknown token ends the cost', () => {
    const costs = (text: string) => cardTextPieces(text, ['mind']).filter(isTag)[0].costs.map((c) => c.raw);
    expect(costs('[Equip][1][C]')).toEqual(['[1]', '[C]']);
    expect(costs('[Equip] [1][Q]')).toEqual(['[1]']);
    expect(costs('[Equip]  [1]')).toEqual([]);
    expect(costs('[Equip]\n[1]')).toEqual([]);
    expect(costs('[Equip][>] [1]')).toEqual([]);
  });

  it.each<[readonly string[] | null | undefined, string | null, string]>([
    [['calm'], 'calm', '1 Calm Power'],
    [['Order'], 'order', '1 Order Power'],
    [['fury', 'mind'], 'any', '1 Power of any domain'],
    [[], null, '[C]'],
    [null, null, '[C]'],
    [undefined, null, '[C]'],
    [['made up'], null, '[C]'],
  ])('A20 / SYM-004: [C] on a card with domains %j draws %j', (domains, draw, word) => {
    expect(cardTextPieces('[C]', domains)).toEqual([{ kind: 'symbols', raw: '[C]', symbols: [{ raw: '[C]', draw, word }] }]);
  });

  it.each<[string, string | number, string]>([
    ['[0]', 0, '0 energy'],
    ['[12]', 12, '12 energy'],
    ['[R]', 'fury', '1 Fury Power'],
    ['[G]', 'calm', '1 Calm Power'],
    ['[B]', 'mind', '1 Mind Power'],
    ['[O]', 'body', '1 Body Power'],
    ['[P]', 'chaos', '1 Chaos Power'],
    ['[Y]', 'order', '1 Order Power'],
  ])('SYM-003: %s', (raw, draw, word) => {
    expect(cardTextPieces(raw, null)).toEqual([{ kind: 'symbols', raw, symbols: [{ raw, draw, word }] }]);
  });

  it('SYM-001: no text gives no pieces', () => {
    expect(cardTextPieces(null, null)).toEqual([]);
    expect(cardTextPieces('', null)).toEqual([]);
  });

  it('SYM-007 / SYM-008: over all cards and reminders, the pieces join to the exact text and no bracket stays unread', () => {
    const texts = [
      ...live.cards.map((c) => ({ name: c.name, text: c.text ?? '', domains: c.domains })),
      ...buildReminderIndex(live).entries.map((e) => ({ name: `reminder ${e.keywordId}`, text: e.template, domains: ['fury'] })),
    ];
    expect(texts.length).toBeGreaterThan(1100);
    const problems: string[] = [];
    for (const { name, text, domains } of texts) {
      const pieces = cardTextPieces(text, domains);
      if (pieces.map((p) => p.raw).join('') !== text) problems.push(`${name}: not the original text`);
      for (const p of pieces) if (p.kind === 'text' && p.raw.includes('[')) problems.push(`${name}: ${p.raw}`);
      const drawnIn = (p: (typeof pieces)[number]) => (p.kind === 'symbols' ? p.symbols : p.kind === 'tag' ? p.costs : []);
      for (const p of pieces) if (drawnIn(p).some((s) => s.draw === null)) problems.push(`${name}: ${p.raw} draws nothing`);
    }
    expect(problems).toEqual([]);
  });
});
