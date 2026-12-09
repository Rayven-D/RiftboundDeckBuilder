/**
 * SPEC-011 Keyword Explanations 0.3.1 (option A2, H-1001, H-1026), named by requirement ID and acceptance criterion. Real cards
 * come from the committed snapshot `data/cards.json` (1,108 cards, lastUpdated 2026-12-07); fixture cards, named as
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

  it('KW-005: only `text` is read, never altText or extra.watcherText', () => {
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

describe('SPEC-011 0.3.1: trailing reminders only for ability openers, one term per parenthesis (KW-004, KW-031a)', () => {
  const realCards = live.cards;
  const allWordings = (id: string): string[] => {
    const variants = keywordReport(live).find((r) => r.code === 'keyword-wording-variants' && r.keywordId === id);
    return [...(variants?.rawStrings ?? []), ...index.entries.filter((e) => e.keywordId === id).map((e) => e.template)];
  };

  it('KW-004: a term opens an ability when `[>]` or ` — ` follows its `]`; a value inside the term counts as part of it', () => {
    expect(textKeywords('[Level 6][>] This costs [2] less. (While you have 6+ XP, get the effect.)')[0].reminder).toBe('While you have 6+ XP, get the effect.');
    expect(textKeywords('[Legion] — Draw 1. (Get the effect if you\'ve played another card this turn.)')[0].reminder).toBe(
      "Get the effect if you've played another card this turn.",
    );
    expect(textKeywords('[Legion] Draw 1. (Get the effect.)')[0].reminder).toBeNull();
    expect(textKeywords('[Legion]—Draw 1. (Get the effect.)')[0].reminder).toBeNull();
  });

  it('AC 7 / KW-004 / KW-031: fixture lines "[Stun] a unit. (...)", "[Show Off] a gear. (...)" and "[Add] [1]. (...)" give no row', () => {
    for (const line of [
      "[Stun] a unit. (It doesn't deal combat damage this turn.)",
      '[Show Off] a gear. (As you play me, you may reveal a gear.)',
      "[Add] [1]. (Abilities that add resources can't be reacted to.)",
    ]) {
      expect(textKeywords(line).every((k) => k.reminder === null)).toBe(true);
      const card = fx(line);
      expect(cardKeywords(card, buildReminderIndex(snap(card, fx('[Tank] (I must be assigned combat damage first.)'))))).toEqual([]);
    }
  });

  it('AC 7 / KW-031 / KW-035 (real snapshot): Akali, Brash and every real [Add] card show no Add row; no add entry; add reported no-reminder-anywhere', () => {
    const adders = realCards.filter((c) => /\[Add\]/u.test(c.text ?? ''));
    const trailingShape = adders.filter((c) => /\[Add\][^\n]*\. \(/u.test(c.text ?? ''));
    expect(adders.some((c) => c.name === 'Akali, Brash')).toBe(true);
    expect(trailingShape.length).toBe(21);
    for (const c of adders) expect(rowsOf(c).map((r) => r.keywordId)).not.toContain('add');
    expect(index.entries.some((e) => e.keywordId === 'add')).toBe(false);
    expect(keywordReport(live)).toContainEqual(
      expect.objectContaining({ code: 'keyword-no-reminder', keywordId: 'add', reason: 'no-reminder-anywhere' }),
    );
  });

  it('AC 7 (real snapshot): no index entry and no row for stun or show off; Deathknell, Legion and Level still show (ACs 16 to 16b)', () => {
    for (const id of ['stun', 'show off']) {
      expect(index.entries.some((e) => e.keywordId === id)).toBe(false);
      for (const c of realCards) expect(rowsOf(c).map((r) => r.keywordId)).not.toContain(id);
    }
    expect(rowsOf(real('Ferrous Forerunner'))).toEqual([expect.objectContaining({ label: 'Deathknell', tier: 1, reminder: 'When I die, get the effect.' })]);
    expect(rowsOf(real('Dangerous Duo'))).toEqual([
      expect.objectContaining({ label: 'Legion', tier: 1, reminder: "Get the effect if you've played another card this turn." }),
    ]);
    expect(rowsOf(real('Concentrate'))).toEqual([expect.objectContaining({ label: 'Level 6, 11', tier: 1, reminder: 'While you have 6+ XP, get the effect.' })]);
  });

  it('AC 7 / KW-004 (real snapshot): every Deathknell, Legion and Level line with an ability opener and ". (" keeps its trailing reminder', () => {
    let taken = 0;
    let otherTermBetween = 0;
    for (const c of realCards) {
      for (const line of (c.text ?? '').split('\n')) {
        const m = /\[(Deathknell|Legion|Level \d+)\](?:\[>\]| — )(.*?)\. \(/u.exec(line);
        if (!m) continue;
        const first = textKeywords(line).find((k) => k.raw === m[1])!;
        if (/\[\p{L}[^\]]+\]/u.test(m[2])) {
          otherTermBetween++; // AC 16c / 16d: the parenthesis is another term's or nobody's
          expect(first.reminder).toBeNull();
        } else {
          taken++;
          expect(first).toEqual(expect.objectContaining({ raw: m[1], reminder: expect.any(String) }));
        }
      }
    }
    expect(taken).toBe(39); // 21 Deathknell, 9 Legion, 9 Level lines on the 1,108-card snapshot (Sun Disc: `[T]: [Legion] — `)
    expect(otherTermBetween).toBeGreaterThan(0);
  });

  it('KW-004: a parenthesis belongs to one term only (fixture)', () => {
    const ks = textKeywords('[Deathknell][>] [Legion] — Draw 1. (Get the effect if you\'ve played another card this turn.)');
    expect(ks.map((k) => [k.keywordId, k.reminder])).toEqual([
      ['deathknell', null],
      ['legion', "Get the effect if you've played another card this turn."],
    ]);
  });

  it('AC 16d: Carrion Dredger, Deathknell is tier 2 from Tasty Faefolk, Deflect is the index wording, and no Deflect text contains "When I die"', () => {
    const deathknell = index.entries.find((e) => e.keywordId === 'deathknell' && !e.valued)!;
    const deflect = index.entries.find((e) => e.keywordId === 'deflect' && !e.valued)!;
    expect(textKeywords(real('Carrion Dredger').text).find((k) => k.keywordId === 'deflect')!.reminder).toBeNull();
    const rows = rowsOf(real('Carrion Dredger'));
    expect(rows.map((r) => [r.label, r.tier, r.reminder, r.sourceName])).toEqual([
      ['Deathknell', 2, deathknell.template, 'Tasty Faefolk'],
      ['Deflect', 2, deflect.template, deflect.sourceName],
    ]);
    expect(rows.filter((r) => r.keywordId === 'deflect').every((r) => !r.reminder.includes('When I die'))).toBe(true);
  });

  it('AC 16e: on the real snapshot no wording of deflect or mighty contains "When I die"; only the Deathknell entry begins with it', () => {
    expect(allWordings('deflect').length).toBeGreaterThan(0);
    for (const id of ['deflect', 'mighty']) for (const w of allWordings(id)) expect(w).not.toContain('When I die');
    expect(index.entries.filter((e) => e.template.startsWith('When I die')).map((e) => e.keywordId)).toEqual(['deathknell']);
    // Every other keyword: the one remaining "When I die" wording is Predict's own *direct* reminder on Dramatic Visionary
    // (`[Predict 2]. (When I die, look at ...)`, AC 16c), which 0.3.1 does not change; it is a wording variant, not the
    // index wording. Pinned here so a new case shows up.
    const others = new Set(index.entries.map((e) => e.keywordId).filter((id) => id !== 'deathknell'));
    const withDie = [...others].flatMap((id) => allWordings(id).filter((w) => w.includes('When I die')).map((w) => [id, w]));
    expect(withDie).toEqual([['predict', 'When I die, look at the top two cards of your Main Deck. Recycle any of them and put the rest back in any order.']]);
  });
});

describe('SPEC-011 the reminder index (KW-010 to KW-014)', () => {
  it('KW-010 / KW-014: derived from the snapshot, with the snapshot date and no hand-written entries', () => {
    expect(index.asOf).toBe('2026-12-07');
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

  it('AC 17 / KW-034 / KW-036: Baccai Sandspinner, the merged reminder stays with Assault 2 and Deflect is tier 2, in text order', () => {
    const deflect = index.entries.find((e) => e.keywordId === 'deflect' && !e.valued)!;
    // 0.3.1: `[Empower] [5]. ... (Pay the cost: ...)` does not open an ability, so Empower takes no trailing reminder;
    // its only other wordings begin with a cost token (KW-032a), so it has no tier 2 entry and no row.
    expect(rowsOf(real('Baccai Sandspinner')).map((r) => [r.label, r.reminder, r.tier])).toEqual([
      ['Deflect', deflect.template, 2],
      ['Assault 2', "Opponents must pay [A] to choose me with a spell or ability. +2 [S] while I'm an attacker.", 1],
    ]);
  });

  it('AC 19 / KW-054: a Legend (Eye of Twilight) and a fixture token carrying the same text show the same rows', () => {
    const legend = real('Eye of Twilight');
    const token = { ...fx(legend.text ?? ''), category: 'token' };
    const strip = (c: KeywordCard) => cardKeywords(c, index).map((r) => [r.label, r.reminder, r.tier]);
    // 0.3.1: `[Tank]` sits mid-sentence after `[Action][>] [T]: Give a friendly unit`, so it takes no trailing reminder.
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
