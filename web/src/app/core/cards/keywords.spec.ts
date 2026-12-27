/**
 * SPEC-011 Keyword Explanations 0.3.6 (option A2, H-1001, H-1026, H-1038), named by requirement ID and acceptance criterion. Real cards
 * come from the committed snapshot `data/cards.json` (1,108 cards, lastUpdated 2026-12-16); fixture cards, named as
 * such, build the cases the live data does not hold.
 */
import committedSnapshot from '../../../../../data/cards.json';
import {
  EMPTY_REMINDER_INDEX,
  type KeywordCard,
  type KeywordSnapshot,
  buildReminderIndex,
  cardKeywords,
  keywordKey,
  keywordReport,
  parseKeyword,
  textKeywords,
} from './keywords';

const live = committedSnapshot as unknown as KeywordSnapshot & { cards: KeywordCard[] };
const index = buildReminderIndex(live);
const real = (name: string): KeywordCard => {
  const card = live.cards.find((c) => c.name === name);
  if (!card) throw new Error(`no card ${name} in data/cards.json`);
  return card;
};
const rowsOf = (card: KeywordCard, opts?: { tier2?: boolean }) => cardKeywords(card, index, opts);

let seq = 0;
/** A fixture card (not Riot data). */
const fx = (text: string | null, over: Partial<KeywordCard> = {}): KeywordCard => {
  seq++;
  return { cardKey: `fixture ${seq}`, name: `Fixture ${seq}`, text, keywords: [], printingIds: [`ZZZ-${String(seq).padStart(3, '0')}/999`], ...over };
};
const snap = (...cards: KeywordCard[]): KeywordSnapshot => ({ source: { lastUpdated: '2026-12-07T17:46:38+00:00' }, cards });

describe('SPEC-011 keywordKey and value parsing (KW-032, KW-033)', () => {
  it('KW-033: NFKC, lower-case, trim, collapsed spaces, one enclosing bracket pair, trailing punctuation', () => {
    expect(keywordKey('  ASSAULT  ')).toBe('assault');
    expect(keywordKey('[Tank]')).toBe('tank');
    expect(keywordKey('tank.')).toBe('tank');
    expect(keywordKey('Ｔａｎｋ')).toBe('tank'); // NFKC full-width
    expect(keywordKey('show  off')).toBe('show off');
    expect(keywordKey('Quick-Draw')).toBe('quick-draw'); // hyphen kept
  });

  it('KW-032: a trailing integer after spaces is the value; no default value, no sums', () => {
    expect(parseKeyword('Assault 2')).toEqual({ keywordId: 'assault', value: 2 });
    expect(parseKeyword('Level 11')).toEqual({ keywordId: 'level', value: 11 });
    expect(parseKeyword('Assault')).toEqual({ keywordId: 'assault', value: null });
    expect(parseKeyword('[Shield 3]')).toEqual({ keywordId: 'shield', value: 3 });
  });

  it('KW-030: blank strings are no keyword', () => {
    expect(parseKeyword('')).toBeNull();
    expect(parseKeyword('   ')).toBeNull();
  });
});

describe('SPEC-011 reading card text (KW-004, KW-005, KW-031)', () => {
  it('AC 1 / KW-004 / KW-011b: Blazing Scorcher (OGN-001) shows its own reminder, verbatim, without the outer parentheses', () => {
    expect(rowsOf(real('Blazing Scorcher'))).toEqual([
      {
        keywordId: 'accelerate',
        label: 'Accelerate',
        values: [],
        reminder: 'You may pay [1][C] as an additional cost to have me enter ready.',
        tier: 1,
        sourceCardKey: 'blazing scorcher',
        sourceName: 'Blazing Scorcher',
      },
    ]);
  });

  it('AC 2 / KW-032 / KW-034: Chemtech Enforcer shows one "Assault 2" row with its own text', () => {
    const rows = rowsOf(real('Chemtech Enforcer'));
    expect(rows.map((r) => [r.label, r.reminder, r.tier, r.sourceName])).toEqual([
      ['Assault 2', "+2 [S] while I'm an attacker.", 1, 'Chemtech Enforcer'],
    ]);
  });

  it('AC 3 / KW-004 / KW-032a: cost tokens before the reminder (Blighted Battleaxe, [Equip] [1][C])', () => {
    const rows = rowsOf(real('Blighted Battleaxe'));
    expect(rows.map((r) => [r.label, r.reminder, r.tier])).toEqual([['Equip', '[1][C]: Attach this to a unit you control.', 1]]);
  });

  it('AC 8 / KW-004: symbol tokens are not terms', () => {
    expect(textKeywords('+1 [S] (a stray note.)')).toEqual([]);
    expect(textKeywords('[1][C] [A] [>] (x)')).toEqual([]);
  });

  it('KW-004: an unbalanced parenthesis is not a reminder; nested pairs are counted', () => {
    expect(textKeywords('[Tank] (I must be assigned (first.)')[0].reminder).toBeNull();
    expect(textKeywords('[Tank] (I must (really) be first.)')[0].reminder).toBe('I must (really) be first.');
    expect(textKeywords('[Predict 2]. (Look at the top 2 cards.)')[0].reminder).toBe('Look at the top 2 cards.');
  });

  it('KW-004 (builder choice): a term inside a reminder is part of that explanation, not a keyword of the card', () => {
    // Yone, Blademaster: "[Weaponmaster] (When you play me, you may [Equip] one of ...)".
    expect(rowsOf(real('Yone, Blademaster')).map((r) => r.label)).toEqual(['Weaponmaster']);
  });

  it('KW-005: only `text` and `effect` are read, never altText or extra.watcherText', () => {
    const card = { ...fx('No keyword here.'), altText: '[Tank] (I must be assigned combat damage first.)', extra: { watcherText: '[Tank] (x.)' } };
    expect(cardKeywords(card, buildReminderIndex(snap(card, fx('[Tank] (I must be assigned combat damage first.)'))))).toEqual([]);
  });

  it('AC 18 / KW-056: text null or missing, or no keyword with a reminder: no rows', () => {
    expect(rowsOf(fx(null))).toEqual([]);
    expect(rowsOf({ cardKey: 'x', name: 'X' })).toEqual([]);
    expect(rowsOf(fx('Draw 2.'))).toEqual([]);
  });
});

describe('SPEC-011 trailing reminders (KW-004 trailing shape, ACs 16 to 16c)', () => {
  it('AC 16: Ferrous Forerunner, Deathknell takes the trailing reminder', () => {
    expect(rowsOf(real('Ferrous Forerunner')).map((r) => [r.label, r.reminder, r.tier, r.sourceName])).toEqual([
      ['Deathknell', 'When I die, get the effect.', 1, 'Ferrous Forerunner'],
    ]);
  });

  it('AC 16a: Dangerous Duo, Legion takes the trailing reminder', () => {
    expect(rowsOf(real('Dangerous Duo')).map((r) => [r.label, r.reminder, r.tier])).toEqual([
      ['Legion', "Get the effect if you've played another card this turn.", 1],
    ]);
  });

  it('AC 16b: Concentrate shows one "Level 6, 11" chip with the first tier 1 reminder', () => {
    expect(rowsOf(real('Concentrate')).map((r) => [r.label, r.values, r.reminder, r.tier])).toEqual([
      ['Level 6, 11', [6, 11], 'While you have 6+ XP, get the effect.', 1],
    ]);
  });

  it('AC 16b / KW-013: a lone "[Level 11][>] <effect>." line is tier 2 with the value slot filled', () => {
    const entry = index.entries.find((e) => e.keywordId === 'level' && e.valued)!;
    const [row] = rowsOf(fx('[Level 11][>] This costs [4] less.'));
    expect(row).toEqual({
      keywordId: 'level',
      label: 'Level 11',
      values: [11],
      reminder: 'While you have 11+ XP, get the effect.',
      tier: 2,
      sourceCardKey: entry.sourceCardKey,
      sourceName: entry.sourceName,
    });
  });

  it("AC 16c: Dramatic Visionary, the parenthesis is Predict's; Deathknell is tier 2", () => {
    const deathknell = index.entries.find((e) => e.keywordId === 'deathknell' && !e.valued)!;
    expect(rowsOf(real('Dramatic Visionary')).map((r) => [r.label, r.reminder, r.tier])).toEqual([
      ['Deathknell', deathknell.template, 2],
      ['Predict 2', 'When I die, look at the top two cards of your Main Deck. Recycle any of them and put the rest back in any order.', 1],
    ]);
  });

  it('AC 16c: Carrion Dredger, another bracketed term lies between, so Deathknell is tier 2', () => {
    const rows = rowsOf(real('Carrion Dredger'));
    expect(rows[0]).toEqual(expect.objectContaining({ label: 'Deathknell', tier: 2, reminder: 'When I die, get the effect.' }));
    expect(rows[0].sourceName).not.toBe('Carrion Dredger');
  });

  it('AC 16c: Aurok General, "(including me)" is no trailing reminder and Empowered gets no row', () => {
    expect(textKeywords('[Empowered][>] Your units that are [Empowered] have +2 [S] (including me).').every((k) => k.reminder === null)).toBe(true);
    expect(rowsOf(real('Aurok General')).map((r) => r.keywordId)).toEqual(['empower']);
  });
});

describe('SPEC-011 0.3.2: trailing reminders by opener and object shape, one term per parenthesis (KW-004, KW-031, KW-031a)', () => {
  const realCards = live.cards;
  const report = keywordReport(live);
  const allWordings = (id: string): string[] => {
    const variants = report.find((r) => r.code === 'keyword-wording-variants' && r.keywordId === id);
    return [...(variants?.rawStrings ?? []), ...index.entries.filter((e) => e.keywordId === id).map((e) => e.template)];
  };
  const reminderOf = (line: string, id: string) => textKeywords(line).find((k) => k.keywordId === id)!.reminder;

  it('KW-004 opener shape: `[>]` or ` — ` right after `]`, the parenthesis after ". "; a value inside the term counts as part of it', () => {
    expect(reminderOf('[Level 6][>] This costs [2] less. (While you have 6+ XP, get the effect.)', 'level')).toBe('While you have 6+ XP, get the effect.');
    expect(reminderOf("[Legion] — Draw 1. (Get the effect if you've played another card this turn.)", 'legion')).toBe(
      "Get the effect if you've played another card this turn.",
    );
    expect(reminderOf('[Legion]—Draw 1. (Get the effect.)', 'legion')).toBeNull();
    // `[>]` opener without a period: no reminder (only a ` — ` opener may drop the period).
    expect(reminderOf('[Level 6][>] This costs [2] less (While you have 6+ XP, get the effect.)', 'level')).toBeNull();
  });

  it('KW-004 opener shape: a ` — ` opener needs no period; no other term may lie between', () => {
    expect(reminderOf('[Empower] — Discard 1 (Pay the cost: Empower me. Use only if not Empowered.)', 'empower')).toBe(
      'Pay the cost: Empower me. Use only if not Empowered.',
    );
    expect(reminderOf('[Empower] — [1] or [C] (Pay either cost: Empower me. Use only if not Empowered.)', 'empower')).toBe(
      'Pay either cost: Empower me. Use only if not Empowered.',
    );
    expect(reminderOf('[Deathknell] — If I was [Mighty], draw 2. (When I die, get the effect.)', 'deathknell')).toBeNull();
  });

  it('KW-004 object shape: first term on its line, one space and a plain word after it, ". (" after the object; terms and tokens may lie between', () => {
    expect(reminderOf("[Stun] a unit. (It doesn't deal combat damage this turn.)", 'stun')).toBe("It doesn't deal combat damage this turn.");
    expect(reminderOf("Spend 2 XP: [Buff] me. (Give me a +1 [S] buff if I don't have one.)", 'buff')).toBe("Give me a +1 [S] buff if I don't have one.");
    expect(reminderOf('[Show Off] a card with Energy cost [7] or more. (As you play this, ...)', 'show off')).toBe('As you play this, ...');
    // A term or symbol token between is fine, and the term between is still a keyword of the card (bare).
    expect(textKeywords('[Buff] a unit and [Stun] it. (Give it a buff.)').map((k) => [k.keywordId, k.reminder])).toEqual([
      ['buff', 'Give it a buff.'],
      ['stun', null],
    ]);
  });

  it('KW-004 object shape: no plain word after the term, no ". (", or a symbol token just before the period: no trailing reminder', () => {
    expect(reminderOf("[Add] [A] at the start of your next Main Phase. (Abilities that add resources can't be reacted to.)", 'add')).toBeNull();
    expect(reminderOf("Pay any amount of Energy to [Add] that much [A]. (Abilities that add resources can't be reacted to.)", 'add')).toBeNull();
    expect(reminderOf('[Stun], then draw 1. (It does not deal combat damage.)', 'stun')).toBeNull();
    expect(reminderOf('[Stun] a unit (It does not deal combat damage.)', 'stun')).toBeNull();
    expect(reminderOf('[Stun] a unit. Draw 1.\n(It does not deal combat damage.)', 'stun')).toBeNull();
  });

  it('KW-004: a parenthesis belongs to one term only; a term not first on its line takes none', () => {
    expect(textKeywords("[Deathknell][>] [Legion] — Draw 1. (Get the effect if you've played another card this turn.)").map((k) => [k.keywordId, k.reminder])).toEqual([
      ['deathknell', null],
      ['legion', null],
    ]);
    expect(textKeywords("[T]: [Reaction] — Pay any amount of Energy to [Add] that much [A]. (Abilities that add resources can't be reacted to.)").map((k) => k.reminder)).toEqual([
      null,
      null,
    ]);
    // A direct reminder is taken first: the term before it gets no trailing one.
    expect(textKeywords('[Deathknell][>] [Predict 2]. (When I die, look.)').map((k) => [k.keywordId, k.reminder])).toEqual([
      ['deathknell', null],
      ['predict', 'When I die, look.'],
    ]);
  });

  it('AC 7 / KW-004 / KW-031: a fixture "[Add] [1]. (...)" line gives no row', () => {
    const line = "[Add] [1]. (Abilities that add resources can't be reacted to.)";
    expect(textKeywords(line).every((k) => k.reminder === null)).toBe(true);
    const card = fx(line);
    expect(cardKeywords(card, buildReminderIndex(snap(card, fx('[Tank] (I must be assigned combat damage first.)'))))).toEqual([]);
  });

  it('AC 7 / KW-031 / KW-035 (real snapshot): Blue Sentinel, every real [Add] line with a parenthesis and Akali, Brash show no Add row; no add entry; add reported no-reminder-anywhere', () => {
    const sentinel = real('Blue Sentinel');
    expect(sentinel.text).toContain("When I hold, [Add] [A] at the start of your next Main Phase. (Abilities that add resources can't be reacted to.)");
    expect(real('Akali, Brash').text).toContain('[Add] [1][A].');
    const adders = realCards.filter((c) => /\[Add\]/u.test(c.text ?? ''));
    const withParen = adders.filter((c) => /\[Add\][^\n]*\. \(/u.test(c.text ?? ''));
    expect(withParen.map((c) => c.name)).toEqual(expect.arrayContaining(['Blue Sentinel', 'Dragonsoul Sage', 'Ancient Henge']));
    expect(withParen.length).toBe(21);
    for (const c of adders) expect(rowsOf(c).map((r) => r.keywordId)).not.toContain('add');
    expect(rowsOf(sentinel).map((r) => r.keywordId)).toEqual(['shield']);
    expect(index.entries.some((e) => e.keywordId === 'add')).toBe(false);
    expect(report).toContainEqual(expect.objectContaining({ code: 'keyword-no-reminder', keywordId: 'add', reason: 'no-reminder-anywhere' }));
  });

  it('AC 7 (real snapshot): Deathknell, Legion and Level still show (ACs 16 to 16b), and Show Off, Stun, Buff and Empower show theirs (ACs 16f to 16i)', () => {
    expect(rowsOf(real('Ferrous Forerunner'))).toEqual([expect.objectContaining({ label: 'Deathknell', tier: 1, reminder: 'When I die, get the effect.' })]);
    expect(rowsOf(real('Dangerous Duo'))).toEqual([
      expect.objectContaining({ label: 'Legion', tier: 1, reminder: "Get the effect if you've played another card this turn." }),
    ]);
    expect(rowsOf(real('Concentrate'))).toEqual([expect.objectContaining({ label: 'Level 6, 11', tier: 1, reminder: 'While you have 6+ XP, get the effect.' })]);
    for (const [name, id] of [
      ['Battle Preparations', 'show off'],
      ['Back Off', 'stun'],
      ['Crowd Favorite', 'buff'],
      ['Escaped Grayback', 'empower'],
    ]) {
      expect(rowsOf(real(name))).toContainEqual(expect.objectContaining({ keywordId: id, tier: 1, sourceName: name }));
      expect(index.entries.some((e) => e.keywordId === id)).toBe(true);
    }
  });

  it('AC 7 / KW-004 (real snapshot): every first-on-line Deathknell, Legion and Level opener line with ". (" and no term between keeps its trailing reminder', () => {
    let taken = 0;
    let none = 0;
    for (const c of realCards) {
      for (const line of (c.text ?? '').split('\n')) {
        const m = /\[(Deathknell|Legion|Level \d+)\](?:\[>\]| — )(.*?)\. \(/u.exec(line);
        if (!m) continue;
        const term = textKeywords(line).find((k) => k.raw === m[1])!;
        const firstOnLine = !/\[\p{L}[^\]]+\]/u.test(line.slice(0, m.index));
        if (!firstOnLine || /\[\p{L}[^\]]+\]/u.test(m[2])) {
          none++; // AC 16c / 16d, KW-004 0.3.2: another term between, or not first on its line
          expect(term.reminder).toBeNull();
        } else {
          taken++;
          expect(term).toEqual(expect.objectContaining({ raw: m[1], reminder: expect.any(String) }));
        }
      }
    }
    // 1,108-card snapshot: 0.3.1 took 39 lines; Baccai Witherclaw and Noxian Emissary (`[Empowered][>][>>][Deathknell][>]`)
    // no longer do, as their Deathknell is not first on its line (0.3.2).
    expect(taken).toBe(37);
    expect(none).toBeGreaterThan(0);
  });

  it('AC 16d: Carrion Dredger, Deathknell is tier 2 from Tasty Faefolk, Deflect is the index wording, and no Deflect text contains "When I die"', () => {
    const deathknell = index.entries.find((e) => e.keywordId === 'deathknell' && !e.valued)!;
    const deflect = index.entries.find((e) => e.keywordId === 'deflect' && !e.valued)!;
    expect(textKeywords(real('Carrion Dredger').text).every((k) => k.reminder === null)).toBe(true);
    const rows = rowsOf(real('Carrion Dredger'));
    expect(rows.map((r) => [r.label, r.tier, r.reminder, r.sourceName])).toEqual([
      ['Deathknell', 2, deathknell.template, 'Tasty Faefolk'],
      ['Deflect', 2, deflect.template, deflect.sourceName],
    ]);
    expect(rows.filter((r) => r.keywordId === 'deflect').every((r) => !r.reminder.includes('When I die'))).toBe(true);
  });

  it('AC 16e: on the real snapshot no wording of deflect or mighty contains "When I die", and no wording comes from Carrion Dredger\'s parenthesis', () => {
    for (const id of ['deflect', 'mighty']) {
      expect(allWordings(id).length).toBeGreaterThan(0);
      for (const w of allWordings(id)) expect(w).not.toContain('When I die');
    }
    const text = real('Carrion Dredger').text!;
    const paren = text.slice(text.indexOf('(') + 1, text.lastIndexOf(')'));
    const ids = new Set(index.entries.map((e) => e.keywordId));
    for (const id of ids) expect(allWordings(id)).not.toContain(paren);
    // Predict's own direct reminder on Dramatic Visionary is legitimate and stays on predict (a wording variant).
    expect(allWordings('predict')).toContain('When I die, look at the top two cards of your Main Deck. Recycle any of them and put the rest back in any order.');
  });

  it('AC 16f: Battle Preparations "[Show Off] a gear. (...)" shows Reaction (tier 1) and Show Off (tier 1) with its own reminder; Rousing Display\'s "... Energy cost [7] or more. (...)" too', () => {
    expect(real('Battle Preparations').text).toContain('[Show Off] a gear. (As you play this, you may reveal a gear from hand or pick a friendly gear.)');
    expect(rowsOf(real('Battle Preparations')).map((r) => [r.label, r.tier, r.reminder, r.sourceName])).toEqual([
      ['Reaction', 1, 'Play any time, even before spells and abilities resolve.', 'Battle Preparations'],
      ['Show Off', 1, 'As you play this, you may reveal a gear from hand or pick a friendly gear.', 'Battle Preparations'],
    ]);
    expect(rowsOf(real('Rousing Display')).find((r) => r.keywordId === 'show off')).toEqual(
      expect.objectContaining({ label: 'Show Off', tier: 1, reminder: 'As you play this, you may reveal such a card from hand or pick a friendly one.', sourceName: 'Rousing Display' }),
    );
  });

  it('AC 16f stated case / KW-004 rule (2) / KW-034: Gutter Guardian, `[Hidden]. (` is Hidden\'s direct reminder (taken first), so Hidden shows the first tier 1 reminder and Show Off is tier 2 (KW-012a)', () => {
    const line = real('Gutter Guardian').text!.split('\n')[1];
    expect(line).toBe('[Show Off] a card with [Hidden]. (As you play me, you may reveal such a card from hand or pick another friendly one on the board.)');
    expect(textKeywords(line).map((k) => [k.keywordId, k.reminder])).toEqual([
      ['show off', null],
      ['hidden', 'As you play me, you may reveal such a card from hand or pick another friendly one on the board.'],
    ]);
    const showOff = index.entries.find((e) => e.keywordId === 'show off' && e.objectPhrase === 'a card')!;
    expect(rowsOf(real('Gutter Guardian')).map((r) => [r.label, r.tier, r.reminder, r.sourceName])).toEqual([
      ['Hidden', 1, 'Hide now for [A] to react with later for [0].', 'Gutter Guardian'],
      ['Show Off', 2, showOff.template, 'The Empyrean'],
    ]);
  });

  it('AC 16g: Stun, object shape: Back Off "[Stun] a unit. (...)" and Blast Cone "to [Stun] it. (...)" give a Stun row', () => {
    const stun = "It doesn't deal combat damage this turn.";
    expect(rowsOf(real('Back Off')).find((r) => r.keywordId === 'stun')).toEqual(expect.objectContaining({ label: 'Stun', tier: 1, reminder: stun, sourceName: 'Back Off' }));
    expect(real('Blast Cone').text).toContain("you may exhaust this to [Stun] it. (It doesn't deal combat damage this turn.)");
    expect(rowsOf(real('Blast Cone'))).toEqual([expect.objectContaining({ label: 'Stun', tier: 1, reminder: stun, sourceName: 'Blast Cone' })]);
  });

  it('AC 16h / KW-036: Buff, object shape: Crowd Favorite shows Hunt, then Buff', () => {
    expect(rowsOf(real('Crowd Favorite')).map((r) => [r.label, r.tier, r.reminder])).toEqual([
      ['Hunt', 1, 'When I conquer or hold, gain 1 XP.'],
      ['Buff', 1, "Give me a +1 [S] buff if I don't have one."],
    ]);
  });

  it('AC 16i / KW-004 / KW-012 / KW-013 / KW-032a: Empower, dash without a period, tier 2 generic wording, and every [Empower] card has a row again', () => {
    expect(rowsOf(real('Escaped Grayback')).map((r) => [r.label, r.tier, r.reminder])).toEqual([
      ['Empower', 1, 'Pay the cost: Empower me. Use only if not Empowered.'],
    ]);
    expect(rowsOf(real('Boy Who Shattered Time')).find((r) => r.keywordId === 'empower')).toEqual(
      expect.objectContaining({ tier: 1, reminder: 'Use only if not Empowered.' }),
    );
    const entry = index.entries.find((e) => e.keywordId === 'empower' && !e.valued)!;
    expect(entry.template).toBe('Pay the cost: Empower me. Use only if not Empowered.');
    expect(real('Baccai Sandspinner').text).toContain('[Empower] [5]. This ability costs [3] less if you control 4 or fewer runes. (Pay the cost:');
    expect(rowsOf(real('Baccai Sandspinner')).find((r) => r.keywordId === 'empower')).toEqual(
      expect.objectContaining({ tier: 2, reminder: entry.template, sourceName: entry.sourceName }),
    );
    const empowerCards = realCards.filter((c) => /\[Empower\]/u.test(c.text ?? ''));
    expect(empowerCards.length).toBe(40);
    for (const c of empowerCards) expect(rowsOf(c).map((r) => r.keywordId)).toContain('empower');
    expect(report.some((r) => r.keywordId === 'empower' && r.code === 'keyword-no-reminder')).toBe(false);
    // KW-032a: the cost-token wording shows only on the cards that print it.
    expect(rowsOf(real('Akali, Deadly Weapon'))[0]).toEqual(expect.objectContaining({ tier: 1, reminder: '[2][C]: Empower me. Use only if not Empowered.' }));
    expect(index.entries.every((e) => !e.template.startsWith('['))).toBe(true);
    expect(rowsOf(real('Escaped Grayback')).map((r) => r.keywordId)).not.toContain('empowered');
  });
});

describe('SPEC-011 the reminder index (KW-010 to KW-014)', () => {
  it('KW-010 / KW-014: derived from the snapshot, with the snapshot date and no hand-written entries', () => {
    expect(index.asOf).toBe('2026-12-16');
    expect(index.entries.length).toBeGreaterThan(30);
    expect(index.entries.map((e) => e.keywordId)).not.toContain('empowered');
  });

  it('AC 21 / KW-014: the same snapshot built twice (or in another card order) gives an equal index, source cards included', () => {
    expect(buildReminderIndex(live)).toEqual(index);
    expect(buildReminderIndex({ ...live, cards: [...live.cards].reverse() })).toEqual(index);
  });

  it('KW-056: a missing snapshot or no cards gives the empty index, and no card gets rows', () => {
    expect(buildReminderIndex(null)).toEqual(EMPTY_REMINDER_INDEX);
    expect(buildReminderIndex({ cards: [] })).toEqual(EMPTY_REMINDER_INDEX);
    expect(cardKeywords(real('Blazing Scorcher'), EMPTY_REMINDER_INDEX)).toEqual([]);
  });

  it('AC 4 / KW-031a / KW-012 / KW-013: Akshan, Mischievous prints [Weaponmaster] bare and shows the canonical wording from another card', () => {
    const wording = "When you play me, you may [Equip] one of your Equipment to me for [A] less, even if it's already attached.";
    const carriers = live.cards
      .filter((c) => textKeywords(c.text).some((k) => k.keywordId === 'weaponmaster' && k.reminder === wording))
      .sort((a, b) => (a.printingIds![0] < b.printingIds![0] ? -1 : 1));
    const [row] = rowsOf(real('Akshan, Mischievous'));
    expect(row).toEqual(expect.objectContaining({ label: 'Weaponmaster', reminder: wording, tier: 2 }));
    expect(row.sourceName).toBe(carriers[0].name);
    expect(row.sourceName).not.toBe('Akshan, Mischievous');
  });

  it('AC 5 / KW-003: tier 2 switched off: no Weaponmaster row for Akshan; ACs 1 to 3 unchanged', () => {
    expect(rowsOf(real('Akshan, Mischievous'), { tier2: false })).toEqual([]);
    for (const name of ['Blazing Scorcher', 'Chemtech Enforcer', 'Blighted Battleaxe']) {
      expect(rowsOf(real(name), { tier2: false })).toEqual(rowsOf(real(name)));
    }
  });

  it('AC 9 / KW-012: different wordings, the most frequent wins (fixture Deflect cards)', () => {
    const a = 'Opponents must pay [A] to choose me with a spell or ability.';
    const b = 'Opponents must pay [A] for each time they choose me with a spell or ability.';
    const s = snap(...[a, a, a, b, b].map((w) => fx(`[Deflect] (${w})`)), fx('I have [Deflect].'));
    const bare = s.cards![5];
    expect(cardKeywords(bare, buildReminderIndex(s))[0].reminder).toBe(a);
    const variants = keywordReport(s).find((r) => r.code === 'keyword-wording-variants' && r.keywordId === 'deflect')!;
    expect(variants.rawStrings).toEqual([a, b]);
    expect(variants.wordingCounts).toEqual([3, 2]);
  });

  it('AC 10 / KW-012: a tie goes to the wording whose lowest first printing id is lowest; that card is the source', () => {
    const ogn = fx('[Tank] (Wording O.)', { name: 'Ogn Card', cardKey: 'ogn card', printingIds: ['OGN-040/298'] });
    const s = snap(
      fx('[Tank] (Wording S.)', { printingIds: ['SFD-010/221'] }),
      fx('[Tank] (Wording S.)', { printingIds: ['SFD-090/221'] }),
      fx('[Tank] (Wording O.)', { printingIds: ['UNL-001/219'] }),
      ogn,
    );
    const entry = buildReminderIndex(s).entries.find((e) => e.keywordId === 'tank')!;
    expect([entry.template, entry.sourceName, entry.cardCount]).toEqual(['Wording O.', 'Ogn Card', 2]);
  });

  it('AC 11 / KW-012 / KW-013: the value slot {N} carries Assault 2 and 3 into a bare Assault 4', () => {
    const bare = fx('[Assault 4]');
    const s = snap(fx("[Assault 2] (+2 [S] while I'm an attacker.)"), fx("[Assault 3] (+3 [S] while I'm an attacker.)"), bare);
    expect(buildReminderIndex(s).entries).toEqual([expect.objectContaining({ keywordId: 'assault', valued: true, template: "+{N} [S] while I'm an attacker.", cardCount: 2 })]);
    expect(cardKeywords(bare, buildReminderIndex(s)).map((r) => [r.label, r.reminder, r.tier])).toEqual([['Assault 4', "+4 [S] while I'm an attacker.", 2]]);
  });

  it('AC 12 / KW-013 / KW-035: no fallback between valued and value-less entries', () => {
    const bare = fx('When I attack, [Hunt].', { cardKey: 'bare hunt' });
    const s = snap(fx('[Hunt 2] (When I conquer or hold, gain 2 XP.)'), bare);
    expect(cardKeywords(bare, buildReminderIndex(s))).toEqual([]);
    expect(keywordReport(s)).toContainEqual(
      expect.objectContaining({ code: 'keyword-no-reminder', keywordId: 'hunt', reason: 'no-entry-for-kind', cardKeys: ['bare hunt'] }),
    );
  });

  it('KW-032a: a reminder that begins with a cost token is never reused for tier 2', () => {
    const bare = fx('[Equip] this.', { cardKey: 'bare equip' });
    const s = snap(fx('[Equip] [1][C] ([1][C]: Attach this to a unit you control.)'), bare);
    expect(buildReminderIndex(s).entries).toEqual([]);
    expect(cardKeywords(bare, buildReminderIndex(snap(...s.cards!, fx('[Tank] (T.)'))))).toEqual([]);
    expect(keywordReport(s)).toContainEqual(expect.objectContaining({ code: 'keyword-no-reminder', keywordId: 'equip', reason: 'no-entry-for-kind' }));
  });
});

describe('SPEC-011 refresh (KW-060)', () => {
  it('KW-060: a new snapshot re-derives the index: a new keyword appears, a changed reminder changes, a keyword whose last reminder disappears leaves', () => {
    const tank = (text: string) => fx(text, { cardKey: 'tank card', name: 'Tank Card', printingIds: ['ZZZ-500/999'] });
    const before = snap(
      tank('[Tank] (I must be assigned combat damage first.)'),
      fx('[Ganking] (I can move from battlefield to battlefield.)', { cardKey: 'ganker' }),
      fx('Plain text, no keyword.', { cardKey: 'plain' }),
    );
    const after = snap(
      tank('[Tank] (I must be assigned all combat damage first.)'),
      fx('[Ganking] I can move.', { cardKey: 'ganker' }),
      fx('[Hidden] (Hide now for [A].)', { cardKey: 'plain' }),
    );
    const view = (s: KeywordSnapshot) => buildReminderIndex(s).entries.map((e) => [e.keywordId, e.template]);
    expect(view(before)).toEqual([
      ['ganking', 'I can move from battlefield to battlefield.'],
      ['tank', 'I must be assigned combat damage first.'],
    ]);
    expect(view(after)).toEqual([
      ['hidden', 'Hide now for [A].'],
      ['tank', 'I must be assigned all combat damage first.'],
    ]);
    // The new snapshot is the only input: the card's row follows it, and the leaving keyword is reported (KW-035).
    expect(cardKeywords(after.cards![0], buildReminderIndex(after))[0].reminder).toBe('I must be assigned all combat damage first.');
    expect(keywordReport(after)).toContainEqual(expect.objectContaining({ code: 'keyword-no-reminder', keywordId: 'ganking', reason: 'no-reminder-anywhere' }));
  });
});

describe('SPEC-011 a card’s keywords (KW-030 to KW-036, KW-052)', () => {
  it('AC 6 / KW-031a / KW-052 / KW-002 / KW-035: Akali, Deadly Weapon shows only Empower; Empowered is hidden and reported; RJ’s sentence appears nowhere', () => {
    const rows = rowsOf(real('Akali, Deadly Weapon'));
    expect(rows.map((r) => [r.label, r.reminder])).toEqual([['Empower', '[2][C]: Empower me. Use only if not Empowered.']]);
    const report = keywordReport(live);
    const empowered = report.find((r) => r.code === 'keyword-no-reminder' && r.keywordId === 'empowered')!;
    expect(empowered.reason).toBe('no-reminder-anywhere');
    expect(empowered.cardKeys).toContain('akali deadly weapon');
    const everything = JSON.stringify([rows, index, report]);
    expect(everything).not.toContain('empowers a cards ability');
  });

  it('AC 7 / KW-031 / KW-035: a bare action with no reminder anywhere is no keyword and is reported (fixture snapshot)', () => {
    const card = fx('The first time I move each turn, [Add] [1][A].', { cardKey: 'adder' });
    const s = snap(card, fx('[Tank] (I must be assigned combat damage first.)'));
    expect(cardKeywords(card, buildReminderIndex(s))).toEqual([]);
    expect(keywordReport(s)).toContainEqual(
      expect.objectContaining({ code: 'keyword-no-reminder', keywordId: 'add', reason: 'no-reminder-anywhere', rawStrings: ['Add'], cardKeys: ['adder'] }),
    );
  });

  it('KW-031a: a card that grants a keyword to others also gets its row (fixture)', () => {
    const s = snap(fx('[Deflect] (Opponents must pay [A] to choose me with a spell or ability.)'), fx('Friendly units have [Deflect].'));
    expect(cardKeywords(s.cards![1], buildReminderIndex(s)).map((r) => [r.label, r.tier])).toEqual([['Deflect', 2]]);
  });

  it('AC 13 / KW-030: a non-empty keywords[] wins over the text; its reminder is the card’s own, else tier 2', () => {
    const own = fx("[Accelerate] (You may pay [1][C] as an additional cost to have me enter ready.)\n[Assault 2] (+2 [S] while I'm an attacker.)", { keywords: ['Assault 2'] });
    expect(cardKeywords(own, index).map((r) => [r.label, r.reminder, r.tier])).toEqual([['Assault 2', "+2 [S] while I'm an attacker.", 1]]);
    const other = fx('[Accelerate] (You may pay [1][C] as an additional cost to have me enter ready.)', { keywords: ['Assault 2', '  '] });
    const [row] = cardKeywords(other, index);
    expect([row.label, row.reminder, row.tier]).toEqual(['Assault 2', "+2 [S] while I'm an attacker.", 2]);
    expect(cardKeywords(other, index)).toHaveLength(1);
  });

  it('AC 14 / KW-034: different values share one chip "Level 3, 6" with the first reminder; an exact repeat collapses', () => {
    const two = fx('[Level 3] (While you have 3+ XP, get the effect.)\n[Level 6] (While you have 6+ XP, get the effect.)');
    expect(cardKeywords(two, index).map((r) => [r.label, r.values, r.reminder])).toEqual([['Level 3, 6', [3, 6], 'While you have 3+ XP, get the effect.']]);
    const same = fx('[Level 3] (While you have 3+ XP, get the effect.)\n[Level 3] (While you have 3+ XP, get the effect.)');
    expect(cardKeywords(same, index).map((r) => r.label)).toEqual(['Level 3']);
  });

  it('AC 15 / KW-034 / KW-035: valued and value-less instances of one id give one chip and a keyword-mixed-value row', () => {
    const card = fx('[Hunt] (When I conquer or hold, gain 1 XP.)\n[Hunt 2] (When I conquer or hold, gain 2 XP.)', { cardKey: 'card-x' });
    expect(cardKeywords(card, buildReminderIndex(snap(card))).map((r) => r.label)).toEqual(['Hunt 2']);
    expect(keywordReport(snap(card))).toContainEqual(expect.objectContaining({ code: 'keyword-mixed-value', keywordId: 'hunt', cardKeys: ['card-x'] }));
  });

  it('AC 17 / KW-034 / KW-036 (0.4.0): Baccai Sandspinner, Deflect and Assault 2 each show only their own sentence (tier 1), in text order', () => {
    // 0.3.2: `[Empower] [5]. ... (Pay the cost: ...)` has a token right after the term, so Empower takes no trailing
    // reminder and shows the index's generic wording (tier 2, AC 16i).
    const empower = index.entries.find((e) => e.keywordId === 'empower' && !e.valued)!;
    const card = real('Baccai Sandspinner');
    expect(card.text).toContain("I have [Deflect] and [Assault 2]. (Opponents must pay [A] to choose me with a spell or ability. +2 [S] while I'm an attacker.)");
    const rows = rowsOf(card).map((r) => [r.label, r.reminder, r.tier]);
    expect(rows).toEqual([
      ['Empower', empower.template, 2],
      ['Deflect', 'Opponents must pay [A] to choose me with a spell or ability.', 1],
      ['Assault 2', "+2 [S] while I'm an attacker.", 1],
    ]);
    // Deflect's sentence never appears under Assault 2.
    expect(rows.find((r) => r[0] === 'Assault 2')![1]).not.toContain('Opponents');
  });

  it('AC 17 / KW-034 (0.4.0): the merged parenthesis as a fixture card (the AC text): each term gets its own sentence, tier 1', () => {
    const card = fx("I have [Deflect] and [Assault 2]. (Opponents must pay [A] to choose me with a spell or ability. +2 [S] while I'm an attacker.)");
    expect(textKeywords(card.text).map((k) => [k.raw, k.reminder])).toEqual([
      ['Deflect', 'Opponents must pay [A] to choose me with a spell or ability.'],
      ['Assault 2', "+2 [S] while I'm an attacker."],
    ]);
    expect(rowsOf(card).map((r) => [r.label, r.reminder, r.tier, r.sourceName])).toEqual([
      ['Deflect', 'Opponents must pay [A] to choose me with a spell or ability.', 1, card.name],
      ['Assault 2', "+2 [S] while I'm an attacker.", 1, card.name],
    ]);
  });

  it('AC 17 / KW-034 (0.4.0): a sentence count that differs from the term count gives no term the merged text; each falls back to tier 2', () => {
    const merged = 'While you have 6+ XP, opponents must pay [A] to choose me with a spell or ability and I can move from battlefield to battlefield.';
    const card = fx(`I have [Deflect] and [Ganking]. (${merged})`);
    expect(textKeywords(card.text).map((k) => k.reminder)).toEqual([null, null]);
    const deflect = index.entries.find((e) => e.keywordId === 'deflect' && !e.valued)!;
    const ganking = index.entries.find((e) => e.keywordId === 'ganking' && !e.valued)!;
    expect(rowsOf(card).map((r) => [r.label, r.reminder, r.tier])).toEqual([
      ['Deflect', deflect.template, 2],
      ['Ganking', ganking.template, 2],
    ]);
    // Real case: Fiora, Victorious, three terms and one sentence (`(I'm Mighty while I have 5+ [S].)`).
    const fiora = rowsOf(real('Fiora, Victorious'));
    expect(fiora.filter((r) => ['deflect', 'ganking', 'shield'].includes(r.keywordId)).map((r) => r.tier)).toEqual([2, 2, 2]);
    expect(fiora.map((r) => r.reminder)).not.toContain("I'm Mighty while I have 5+ [S].");
    // With tier 2 off, the merged text is shown under no term.
    expect(rowsOf(card, { tier2: false })).toEqual([]);
  });

  it('AC 17a / KW-034 (H-1441): Garen and Staunch Survivor, a list with a comma that starts its line and one sentence for both: each keyword gets its own wording (tier 2)', () => {
    for (const name of ['Garen, Rugged', 'Staunch Survivor']) {
      expect(real(name).text).toContain("[Assault 2], [Shield 2] (+2 [S] while I'm an attacker or defender.)");
      expect(rowsOf(real(name)).map((r) => [r.label, r.reminder, r.tier]), name).toEqual([
        ['Assault 2', "+2 [S] while I'm an attacker.", 2],
        ['Shield 2', "+2 [S] while I'm a defender.", 2],
      ]);
    }
    // As many sentences as terms: each its own.
    expect(textKeywords('[Tank], [Deflect] (First. Second.)').map((k) => k.reminder)).toEqual(['First.', 'Second.']);
    // Not at the start of its line, no "and": no list (Apprentice Mage), so Empowered stays without a reminder.
    expect(textKeywords(real('Apprentice Mage').text).find((k) => k.keywordId === 'empowered')!.reminder).toBeNull();
    expect(rowsOf(real('Apprentice Mage')).map((r) => r.keywordId)).not.toContain('empowered');
  });

  it('AC 17b / KW-034 (H-1441): One-Two Punch, an action per keyword in one sentence: Buff and Stun each show their own sentence (tier 1)', () => {
    expect(rowsOf(real('One-Two Punch')).filter((r) => r.keywordId !== 'action').map((r) => [r.label, r.reminder, r.tier])).toEqual([
      ['Buff', "Give the friendly unit a +1 [S] buff if it doesn't have one.", 1],
      ['Stun', "The enemy unit doesn't deal combat damage this turn.", 1],
    ]);
    // Another number of sentences changes nothing: the first term keeps the text.
    expect(textKeywords('[Buff] a unit and [Stun] a unit. (Only one sentence.)').map((k) => k.reminder)).toEqual(['Only one sentence.', null]);
    // A term that isn't an action of its own doesn't count (Gutter Guardian's "a card with [Hidden]").
    expect(textKeywords('[Show Off] a card with [Tank]. (One. Two.)').map((k) => k.reminder)).toEqual([null, 'One. Two.']);
  });

  it('AC 25 / KW-005 (H-1799): the keywords of a gear\'s `effect` follow those of its `text`, with the same rules', () => {
    const labels = (name: string) => rowsOf(real(name)).map((r) => [r.label, r.tier]);
    expect(labels("Doran's Shield")).toEqual([['Equip', 1], ['Tank', 1]]);
    expect(labels('Cloth Armor')).toEqual([['Quick-Draw', 1], ['Equip', 1], ['Shield 2', 1]]);
    expect(labels('Nazuman Ntofo')).toEqual([['Shield 2', 1]]);
    // A reminder never reaches from one text into the other.
    expect(rowsOf(fx('[Tank]', { effect: '(Not a reminder.)' })).map((r) => r.tier)).toEqual([2]);
  });

  it('KW-034 (0.4.0) real multi-keyword cards: Block, Breakneck Mech, Grumpy Rockbear (no space after the period) split per term', () => {
    const own = (name: string) => rowsOf(real(name)).filter((r) => r.tier === 1).map((r) => [r.label, r.reminder]);
    expect(own('Block')).toEqual(expect.arrayContaining([
      ['Shield 3', "+3 [S] while it's a defender."],
      ['Tank', 'It must be assigned combat damage first.'],
    ]));
    expect(own('Breakneck Mech')).toEqual([
      ['Deflect', 'Opponents must pay [A] to choose us with a spell or ability.'],
      ['Ganking', 'We can move from battlefield to battlefield.'],
    ]);
    expect(own('Grumpy Rockbear')).toEqual(expect.arrayContaining([
      ['Deflect', 'Opponents must pay [A] to choose me with a spell or ability.'],
      ['Shield 3', "+3 [S] while I'm a defender."],
    ]));
    // Not a list of terms (no "and"): `When I become [Empowered], [Predict 2]. (...)` keeps Predict's two sentences.
    expect(rowsOf(real('Apprentice Mage')).find((r) => r.keywordId === 'predict')!.reminder).toBe(
      'Look at the top 2 cards of your Main Deck. Recycle any of them and put the rest back in any order.',
    );
  });

  it('KW-034 (0.4.0) / KW-011: the reminder index learns the split sentences, never a merged parenthesis', () => {
    const merged = "Opponents must pay [A] to choose me with a spell or ability. +2 [S] while I'm an attacker.";
    expect(index.entries.some((e) => e.template.includes('Opponents') && e.template.includes('attacker'))).toBe(false);
    expect(index.entries.some((e) => e.template === merged)).toBe(false);
    const a = fx(`I have [Deflect] and [Assault 2]. (${merged})`);
    const mismatch = fx('I have [Tank] and [Ganking]. (One sentence for two terms.)');
    const small = buildReminderIndex(snap(a, mismatch));
    expect(small.entries.map((e) => [e.keywordId, e.valued, e.template])).toEqual([
      ['assault', true, "+{N} [S] while I'm an attacker."],
      ['deflect', false, 'Opponents must pay [A] to choose me with a spell or ability.'],
    ]);
  });

  it('AC 19 / KW-054: a Legend (Eye of Twilight) and a fixture token carrying the same text show the same rows', () => {
    const legend = real('Eye of Twilight');
    const token = { ...fx(legend.text ?? ''), category: 'token' };
    const strip = (c: KeywordCard) => cardKeywords(c, index).map((r) => [r.label, r.reminder, r.tier]);
    // `[Tank]` is not the first term on its line (`[Action][>] [T]: Give a friendly unit [Tank] ...`), so it takes no
    // trailing reminder (KW-004, 0.3.2).
    const tank = index.entries.find((e) => e.keywordId === 'tank' && !e.valued)!;
    expect(strip(legend)).toContainEqual(['Tank', tank.template, 2]);
    expect(strip(token)).toEqual(strip(legend));
  });
});

describe('SPEC-011 the build report (KW-035, KW-038)', () => {
  it('AC 22 / KW-038: codes in order, ids in order inside a code, cardKeys capped at 20 and in card order', () => {
    const report = keywordReport(live);
    const codes = ['keyword-mixed-value', 'keyword-no-reminder', 'keyword-wording-variants'];
    const keys = report.map((r) => [codes.indexOf(r.code), r.keywordId] as const);
    const sorted = [...keys].sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
    expect(keys).toEqual(sorted);
    expect(new Set(report.map((r) => r.code))).toEqual(new Set(codes));
    const empowered = report.find((r) => r.keywordId === 'empowered')!;
    expect(empowered.cardCount).toBeGreaterThan(20);
    expect(empowered.cardKeys).toHaveLength(20);
    const order = new Map(live.cards.map((c, i) => [c.cardKey, i]));
    for (const r of report) {
      expect(r.cardKeys.length).toBeLessThanOrEqual(20);
      const pos = r.cardKeys.map((k) => order.get(k)!);
      expect(pos).toEqual([...pos].sort((a, b) => a - b));
    }
  });

  it('KW-035 (d): the live Deflect reminders have more than one wording; the winner is the index wording and comes first', () => {
    const row = keywordReport(live).find((r) => r.code === 'keyword-wording-variants' && r.keywordId === 'deflect')!;
    const entry = index.entries.find((e) => e.keywordId === 'deflect' && !e.valued)!;
    expect(row.rawStrings[0]).toBe(entry.template);
    expect(row.rawStrings.length).toBe(row.wordingCounts!.length);
    expect(row.rawStrings.length).toBeGreaterThan(1);
  });
});

describe('SPEC-011 0.3.3: real-snapshot cases (KW-004 rules 1 to 3, ACs 16j to 16l)', () => {
  const report = keywordReport(live);
  const wordings = (id: string): string[] => [
    ...(report.find((r) => r.code === 'keyword-wording-variants' && r.keywordId === id)?.rawStrings ?? []),
    ...index.entries.filter((e) => e.keywordId === id).map((e) => e.template),
  ];

  it('AC 16j / KW-004 rule 1 / KW-031a: Mystic Vortex, the parenthesis holds [Reaction] itself, so Reaction shows one tier 2 row with the index wording', () => {
    const vortex = real('Mystic Vortex');
    expect(vortex.text).toBe('During showdowns here, cards with [Reaction] cost [A] more to play. (Hidden cards have [Reaction].)');
    expect(textKeywords(vortex.text).every((k) => k.keywordId === 'reaction' && k.reminder === null)).toBe(true);
    const reaction = index.entries.find((e) => e.keywordId === 'reaction' && !e.valued)!;
    expect(reaction.template).toBe('Play any time, even before spells and abilities resolve.');
    expect(rowsOf(vortex).map((r) => [r.label, r.tier, r.reminder, r.sourceName])).toEqual([['Reaction', 2, reaction.template, reaction.sourceName]]);
    expect(reaction.sourceName).not.toBe('Mystic Vortex');
  });

  it('AC 16j: "Hidden cards have [Reaction]." is shown nowhere: no index entry, no wording variant, no card row', () => {
    const shown = 'Hidden cards have [Reaction].';
    for (const id of new Set(index.entries.map((e) => e.keywordId))) expect(wordings(id)).not.toContain(shown);
    for (const c of live.cards) for (const r of rowsOf(c)) expect(r.reminder).not.toBe(shown);
  });

  it('KW-004 rule 1, either shape: a direct or trailing parenthesis holding the term itself is not its reminder (fixtures and Mosstomper)', () => {
    expect(textKeywords('[Tank] (Units with [Tank] are hit first.)')[0].reminder).toBeNull();
    expect(textKeywords('[Stun] a unit. (A [Stun] unit deals no damage.)')[0].reminder).toBeNull();
    // A parenthesis holding another term is still the reminder (rule 1 is about the term itself).
    expect(textKeywords('[Tank] (Like [Deflect], but first.)')[0].reminder).toBe('Like [Deflect], but first.');
    // Real: Mosstomper's `[Deflect]. (While you have 3+ XP, ... a [Deflect] unit ...)` is not Deflect's reminder.
    const moss = real('Mosstomper');
    expect(textKeywords(moss.text).find((k) => k.keywordId === 'deflect')!.reminder).toBeNull();
    for (const w of wordings('deflect')) expect(w).not.toContain('While you have 3+ XP');
  });

  it('AC 16k / KW-004 rule 2: Baccai Witherclaw and Noxian Emissary, Deathknell is not first on its line, so it is tier 2 with the index wording and there is no Empowered row', () => {
    const deathknell = index.entries.find((e) => e.keywordId === 'deathknell' && !e.valued)!;
    expect(deathknell.template).not.toBe('When I die while Empowered, get the effect.');
    for (const name of ['Baccai Witherclaw', 'Noxian Emissary']) {
      const card = real(name);
      expect(card.text).toContain('[Empowered][>][>>][Deathknell][>]');
      expect(card.text).toContain('(When I die while Empowered, get the effect.)');
      const rows = rowsOf(card);
      expect(rows.find((r) => r.keywordId === 'deathknell')).toEqual(
        expect.objectContaining({ label: 'Deathknell', tier: 2, reminder: deathknell.template, sourceName: deathknell.sourceName }),
      );
      expect(rows.some((r) => r.keywordId === 'empowered')).toBe(false);
      expect(rows.some((r) => r.reminder === 'When I die while Empowered, get the effect.')).toBe(false);
    }
  });

  it('AC 16l / KW-004 rule 3 / KW-011: Cleave, the grant line gives Assault 3 tier 1 and counts in the index as a valued assault reminder', () => {
    const cleave = real('Cleave');
    expect(cleave.printingIds).toContain('OGN-004/298');
    expect(cleave.text).toBe("[Action] (Play on your turn or in showdowns.)\nGive a unit [Assault 3] this turn. (+3 [S] while it's an attacker.)");
    expect(rowsOf(cleave).map((r) => [r.label, r.tier, r.reminder])).toEqual([
      ['Action', 1, 'Play on your turn or in showdowns.'],
      ['Assault 3', 1, "+3 [S] while it's an attacker."],
    ]);
    // Counted: a snapshot without Cleave's grant line has one valued assault card fewer behind the entry.
    const withOut = { ...live, cards: live.cards.filter((c) => c.cardKey !== cleave.cardKey) };
    const count = (s: KeywordSnapshot) => keywordReport(s).find((r) => r.code === 'keyword-wording-variants' && r.keywordId === 'assault');
    const entry = index.entries.find((e) => e.keywordId === 'assault' && e.valued)!;
    expect(entry.template).toBe("+{N} [S] while I'm an attacker.");
    expect(wordings('assault')).toContain("+{N} [S] while it's an attacker.");
    expect(count(live)!.cardCount).toBe(count(withOut)!.cardCount + 1);
  });

  it('AC 16l / KW-004 rule 3 / KW-031a: Carrion Dredger, [Deflect] between Deathknell and the parenthesis is still a keyword of the card (tier 2)', () => {
    const rows = rowsOf(real('Carrion Dredger'));
    expect(rows.find((r) => r.keywordId === 'deflect')).toEqual(expect.objectContaining({ label: 'Deflect', tier: 2 }));
  });
});

describe('SPEC-011 0.3.5: tier 2 for object keywords (KW-012a, AC 16m)', () => {
  const showOffEntries = (i = index) => i.entries.filter((e) => e.keywordId === 'show off' && e.objectPhrase !== undefined);

  it('AC 16m / KW-012a / KW-034 / KW-036: Gutter Guardian on the real snapshot has exactly these rows, Show Off from The Empyrean (step 2, `a card`)', () => {
    const rows = rowsOf(real('Gutter Guardian'));
    expect(rows.map((r) => [r.label, r.tier, r.reminder, r.sourceName])).toEqual([
      ['Hidden', 1, 'Hide now for [A] to react with later for [0].', 'Gutter Guardian'],
      ['Show Off', 2, 'As you play me, you may reveal a card from hand or pick another friendly one.', 'The Empyrean'],
    ]);
    expect(index.asOf).toBe('2026-12-16'); // the source line's "as of Dec 16, 2026"
    expect(rows[1].sourceCardKey).toBe(real('The Empyrean').cardKey);
    for (const word of ['Mech', 'gear', 'unit']) expect(rows[1].reminder).not.toContain(word);
  });

  it('KW-012a: the index records object phrases (normalised, lower-case) for Show Off, the KW-012 entry stays first without one', () => {
    const all = index.entries.filter((e) => e.keywordId === 'show off');
    expect(all[0].objectPhrase).toBeUndefined();
    expect(showOffEntries().map((e) => [e.objectPhrase, e.sourceName]).sort()).toEqual(
      [
        ['a card', 'The Empyrean'],
        ['a card with energy cost [7] or more', 'Rousing Display'],
        ['a gear', 'Battle Preparations'],
        ['a mech', 'Incorrigible Construct'],
        ['a unit', 'Primordial Roar'],
      ].sort(),
    );
    expect(textKeywords(real('Gutter Guardian').text).find((k) => k.keywordId === 'show off')!.objectPhrase).toBe('a card with [hidden]');
  });

  it('AC 16m / KW-012a: a card whose own line is `[Show Off] a Mech. (...)` keeps its own text, tier 1 (Incorrigible Construct)', () => {
    expect(rowsOf(real('Incorrigible Construct')).find((r) => r.keywordId === 'show off')).toEqual(
      expect.objectContaining({ tier: 1, reminder: 'As you play me, you may reveal a Mech from hand or pick another friendly Mech.', sourceName: 'Incorrigible Construct' }),
    );
  });

  it('AC 16m / KW-012a step 3: a fixture bare [Show Off] with no object phrase takes the generic phrase `a card` (a prefix of one other phrase, the rest of none)', () => {
    const gear = fx('[Show Off] a gear. (Reveal a gear.)');
    const mech = fx('[Show Off] a Mech. (Reveal a Mech.)');
    const mech2 = fx('[Show Off] a Mech. (Reveal a Mech.)'); // `a Mech` has the most cards: KW-012's plain winner
    const card = fx('[Show Off] a card. (Reveal a card.)');
    const big = fx('[Show Off] a card with Energy cost [7] or more. (Reveal such a card.)');
    const i = buildReminderIndex(snap(gear, mech, mech2, card, big));
    expect(i.entries.find((e) => e.keywordId === 'show off' && e.objectPhrase === undefined)!.template).toBe('Reveal a Mech.');
    const bare = fx('[Show Off]\nDraw 1.');
    expect(cardKeywords(bare, i)).toEqual([expect.objectContaining({ label: 'Show Off', tier: 2, reminder: 'Reveal a card.', sourceName: card.name })]);
  });

  it('KW-012a steps 1 and 2: the same phrase wins, else the longest whole-word prefix (not a mere string prefix)', () => {
    const a = fx('[Show Off] a card. (Reveal a card.)');
    const b = fx('[Show Off] a card with gold. (Reveal a gold card.)');
    const c = fx('[Show Off] a unit. (Reveal a unit.)');
    const i = buildReminderIndex(snap(a, b, c));
    // Bare Show Off with an own phrase: the parenthesis names the term itself, so it is no reminder (KW-004 rule 1).
    const same = fx('[Show Off] a unit. (A [Show Off] unit.)');
    expect(cardKeywords(same, i).find((r) => r.keywordId === 'show off')).toEqual(expect.objectContaining({ tier: 2, reminder: 'Reveal a unit.' }));
    const longest = fx('[Show Off] a card with gold and gems. (A [Show Off] card.)');
    expect(cardKeywords(longest, i).find((r) => r.keywordId === 'show off')!.reminder).toBe('Reveal a gold card.');
    const notWhole = fx('[Show Off] a cardboard box. (A [Show Off] box.)');
    // `a card` is a string prefix of `a cardboard box` but not a whole-word one; no prefix, so step 3: `a card` is the generic phrase.
    expect(cardKeywords(notWhole, i).find((r) => r.keywordId === 'show off')!.reminder).toBe('Reveal a card.');
  });

  it('KW-012a: a keyword with fewer than two distinct object phrases is untouched (no per-phrase entries, KW-012 wording)', () => {
    const i = buildReminderIndex(snap(fx('[Stun] a unit. (No damage.)'), fx('[Stun] a unit. (No damage either.)'), fx('[Stun] (Stunned.)')));
    expect(i.entries.filter((e) => e.keywordId === 'stun').map((e) => e.objectPhrase)).toEqual([undefined]);
  });

  it('KW-012a / KW-035 (d): the build report is unchanged by the per-phrase entries (one variants row for Show Off)', () => {
    const rows = keywordReport(live).filter((r) => r.keywordId === 'show off');
    expect(rows.map((r) => r.code)).toEqual(['keyword-wording-variants']);
    expect(rows[0].rawStrings.length).toBe(rows[0].wordingCounts!.length);
  });
});

describe('SPEC-011 0.3.6: grant lines do not make an object keyword (KW-012a narrowed, AC 16n)', () => {
  const phraseOf = (text: string, id: string) => textKeywords(text).find((k) => k.keywordId === id)?.objectPhrase;

  it('AC 16n / KW-012a: on the real snapshot only Show Off, Stun and Buff have per-phrase entries; none for Assault, Ganking, Tank or Predict', () => {
    const phrased = new Set(index.entries.filter((e) => e.objectPhrase !== undefined).map((e) => e.keywordId));
    expect([...phrased].sort()).toEqual(['buff', 'show off', 'stun']);
  });

  it('AC 16n / KW-012a: Daring Poro (bare [Assault]) keeps the 0.3.4 tier 2 row, `+1 [S] while I\'m an attacker.` (source now Raging Soul, its split sentence has the lower printing id); Raging Soul has its own sentence since 0.4.0 (KW-034 split)', () => {
    const row = rowsOf(real('Daring Poro')).find((r) => r.keywordId === 'assault')!;
    expect([row.tier, row.reminder, row.sourceName]).toEqual([2, "+1 [S] while I'm an attacker.", 'Raging Soul']);
    expect(row.reminder).not.toBe("+1 [S] while they're attackers.");
    // `I have [Assault] and [Ganking]. (+1 [S] while I'm an attacker. I can move ...)`: Assault keeps only its sentence.
    const soul = rowsOf(real('Raging Soul')).find((r) => r.keywordId === 'assault')!;
    expect([soul.tier, soul.reminder, soul.sourceName]).toEqual([1, "+1 [S] while I'm an attacker.", 'Raging Soul']);
  });

  it('AC 16n / KW-012a: Gustwalker\'s bare [Ganking] keeps the 0.3.4 tier 2 row `I can move from battlefield to battlefield.`, and so does every other tier 2 Ganking row', () => {
    const gust = rowsOf(real('Gustwalker')).find((r) => r.keywordId === 'ganking')!;
    expect([gust.tier, gust.reminder, gust.sourceName]).toEqual([2, 'I can move from battlefield to battlefield.', 'Raging Soul']); // 0.4.0: split sentences count (KW-034)
    const tier2 = live.cards.flatMap((c) => rowsOf(c)).filter((r) => r.keywordId === 'ganking' && r.tier === 2);
    expect(tier2.length).toBe(7);
    for (const r of tier2) expect(r.reminder).toBe('I can move from battlefield to battlefield.');
  });

  it('AC 16n / KW-012a: a fixture whose only phrased lines are grants (`Give a unit [Assault 3] this turn. (`, `Give it [Assault 2] this turn if ... . (`) is not an object keyword', () => {
    const a = fx('Give a unit [Assault 3] this turn. (+3 [S] while it\'s an attacker.)');
    const b = fx('Give it [Assault 2] this turn if you control a Mech. (+2 [S] while it\'s an attacker.)');
    expect(phraseOf(a.text!, 'assault')).toBeUndefined();
    expect(phraseOf(b.text!, 'assault')).toBeUndefined();
    const i = buildReminderIndex(snap(a, b));
    expect(i.entries.filter((e) => e.keywordId === 'assault').every((e) => e.objectPhrase === undefined)).toBe(true);
    // The grant line keeps its own tier 1 reminder (KW-004, AC 16l).
    expect(cardKeywords(a, i)).toEqual([expect.objectContaining({ keywordId: 'assault', tier: 1, reminder: "+3 [S] while it's an attacker." })]);
  });

  it('KW-012a (0.3.6): an object phrase needs the clause-initial lead-in (line start, `: `, `, `, `- `, `→ `, `— `, `. ` or the word `to `)', () => {
    for (const lead of ['', 'Spend 2 XP: ', 'When I hold, ', '- ', '→ ', '— ', 'Draw 1. ', 'You may pay [1] to ']) {
      expect(phraseOf(`${lead}[Stun] a unit. (No damage.)`, 'stun')).toBe('a unit');
    }
    for (const lead of ['Give a unit ', 'Give your units here ', 'Into ', 'Pay [1]: give me +2 [S] and ']) {
      expect(phraseOf(`${lead}[Stun] a unit. (No damage.)`, 'stun')).toBeUndefined();
    }
  });

  it('KW-012a (0.3.6): a keyword needs two or more distinct object phrases; one phrase on many lines is not an object keyword (Predict)', () => {
    const i = buildReminderIndex(snap(fx('Draw 1, [Predict] a card. (Look at the top card.)'), fx('Draw 2, [Predict] a card. (Look at it.)')));
    expect(i.entries.filter((e) => e.keywordId === 'predict').map((e) => e.objectPhrase)).toEqual([undefined]);
  });
});
