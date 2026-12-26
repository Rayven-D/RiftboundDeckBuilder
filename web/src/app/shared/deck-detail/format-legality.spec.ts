/**
 * SPEC-005 OWN-149…151 and SPEC-002 LEGAL-F08 (H-720): a deck's main format, the other format's chip and the Rule check
 * per format, over the shipped `data/banlist.json` and `data/formats.json`.
 */
import committedSnapshot from '../../../../../data/cards.json';
import { catalogFromSnapshot, type CardSnapshotFile } from '../../core/cards/card-snapshot';
import { banStatus, computeDeckOwnership } from '../../core/decks';
import { deckFormats, deckRulesOf, formatChip, formatLegality, zoneTarget } from './format-legality';
import { FORMAT_CATALOG, FORMAT_DATA, FORMAT_DECK, FORMAT_FOF_2V2_BANNED, FORMAT_TODAY, YI, deckOf, formatInput } from './format-fixtures';
import { banText } from './detail-view';

describe('Deck formats (SPEC-005 OWN-149…151, SPEC-002 LEGAL-F08)', () => {
  it('SPEC-005 AC 65 OWN-149 / OWN-150: as of 2026-11-28 a Standard deck with Fight or Flight: chip "2v2: legal" and a Banned chip; in 2v2: no ban chip, chip "Standard: not legal"', () => {
    const std = deckFormats(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, 'standard', FORMAT_TODAY);
    expect(std.main.name).toBe('Standard');
    expect(std.main.verdict).toBe('illegal');
    expect(std.chips.map((c) => c.text)).toEqual(['2v2: legal']);
    const banOf = (format: 'standard' | '2v2') => {
      const view = computeDeckOwnership({ ...FORMAT_DECK, format }, { status: 'unavailable' }, FORMAT_CATALOG, FORMAT_DATA.bans, FORMAT_TODAY);
      const fof = view.sections.flatMap((s) => s.cards).find((c) => c.cardKey === 'fight or flight')!;
      return banText(fof.banStatus);
    };
    expect(banOf('standard')).toBe('Banned');

    const two = deckFormats(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, '2v2', FORMAT_TODAY);
    expect(two.main.name).toBe('2v2');
    expect(two.main.verdict).toBe('legal');
    expect(two.main.label).toBe('Legal in 2v2');
    expect(two.chips.map((c) => c.text)).toEqual(['Standard: not legal']);
    expect(banOf('2v2')).toBeNull();
  });

  it('SPEC-002 AC 36 / LEGAL-F05 (b): as of 2026-12-26 the same deck has chip "2v2: not legal"; its 2v2 Rule check says Fight or Flight is banned, with no date', () => {
    const [chip] = deckFormats(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, 'standard', FORMAT_FOF_2V2_BANNED).chips;
    expect(chip).toMatchObject({ text: '2v2: not legal', verdict: 'illegal', buttonLabel: '2v2: not legal. Open rule check for 2v2' });
    expect(chip.ruleCheck!.banned).toEqual([{ text: 'Fight or Flight, banned', zone: 'Main Deck', upcoming: false }]);
    expect(chip.ruleCheck!.failed).toEqual(['Fight or Flight is banned.']);
  });

  it('SPEC-005 AC 66 OWN-149 (c) / OWN-151: the failing chip opens "Rule check: Standard" with Fight or Flight, its zone and ban date; the main Rule check is "Rule check: 2v2"; a legal chip is plain text', () => {
    const two = deckFormats(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, '2v2', FORMAT_TODAY);
    const chip = two.chips[0];
    expect(chip.buttonLabel).toBe('Standard: not legal. Open rule check for Standard');
    expect(chip.ruleCheck!.title).toBe('Rule check: Standard');
    expect(chip.ruleCheck!.banned).toEqual([{ text: 'Fight or Flight, banned since Mar 31, 2026', zone: 'Main Deck', upcoming: false }]);
    expect(chip.ruleCheck!.failed).toEqual(['Fight or Flight is banned.']);
    expect(chip.ruleCheck!.notices).toEqual([]);
    expect(two.main.ruleCheck.title).toBe('Rule check: 2v2');
    expect(two.main.ruleCheck.notices).toEqual([]);

    const std = deckFormats(FORMAT_DATA, FORMAT_CATALOG, FORMAT_DECK, 'standard', FORMAT_TODAY);
    expect(std.chips[0]).toMatchObject({ text: '2v2: legal', ruleCheck: null, buttonLabel: null });
  });

  it('OWN-149 (c), (d): a "not checked" chip that was computed is a button; one that could not be computed is plain text', () => {
    const unknownCard = deckOf(formatInput([{ name: 'Fight or Flight', qty: 2 }, { name: 'No Such Card', qty: 1 }]));
    const computed = deckFormats(FORMAT_DATA, FORMAT_CATALOG, unknownCard, 'standard', FORMAT_TODAY).chips[0];
    expect(computed.verdict).not.toBe('legal');
    expect(computed.buttonLabel).toMatch(/^2v2: not (legal|checked)\. Open rule check for 2v2$/);
    for (const [data, catalog] of [
      [null, FORMAT_CATALOG],
      [FORMAT_DATA, null],
    ] as const) {
      const c = deckFormats(data, catalog, FORMAT_DECK, 'standard', FORMAT_TODAY).chips[0];
      expect(c).toMatchObject({ text: '2v2: not checked', ruleCheck: null, buttonLabel: null });
    }
    const noFormat = { ...FORMAT_DATA, formats: { ...FORMAT_DATA.formats, formats: FORMAT_DATA.formats.formats.filter((f) => f.id !== '2v2') } };
    const l = formatLegality(noFormat, FORMAT_CATALOG, FORMAT_DECK, '2v2', FORMAT_TODAY);
    expect(l.result).toBeNull();
    expect(l.label).toBe('Not fully checked');
    expect(l.ruleCheck.notChecked).toEqual(['The 2v2 rules are not available yet.']);
    expect(formatChip(l)).toMatchObject({ text: '2v2: not checked', buttonLabel: null });
  });

  it('SPEC-005 AC 79 OWN-155 (b) / AC 67 OWN-150 data: a placeholder-dated 2v2 ban reads "Banned" with no date; before 2026-11-23 the 2v2 status is unknown and shows no ban chip', () => {
    const deck = deckOf(formatInput([{ name: 'Stealthy Pursuer', qty: 3 }]), { format: '2v2' });
    const view = computeDeckOwnership(deck, { status: 'unavailable' }, FORMAT_CATALOG, FORMAT_DATA.bans, FORMAT_TODAY);
    const sp = view.sections.flatMap((s) => s.cards).find((c) => c.cardKey === 'stealthy pursuer')!;
    // OWN-155 (H-780): the deck view shows no 2v2 ban status; the engine's `banStatus` still returns it (data, LEGAL-F08 (f)).
    expect(sp.banStatus).toEqual({ status: 'not-banned' });
    expect(banText(sp.banStatus)).toBeNull();
    const data = banStatus(FORMAT_DATA.bans, 'stealthy pursuer', '2v2', 'global', FORMAT_TODAY);
    expect(data).toMatchObject({ status: 'banned', bannedSince: null, waveName: null });
    expect(banText(data)).toBe('Banned');
    const rc = formatLegality(FORMAT_DATA, FORMAT_CATALOG, deck, '2v2', FORMAT_TODAY).ruleCheck;
    expect(rc.banned).toEqual([{ text: 'Stealthy Pursuer, banned', zone: 'Main Deck', upcoming: false }]);
    expect(rc.failed).toContain('Stealthy Pursuer is banned.');

    const early = computeDeckOwnership(deck, { status: 'unavailable' }, FORMAT_CATALOG, FORMAT_DATA.bans, '2026-11-20');
    const cards = early.sections.flatMap((s) => s.cards);
    expect(cards.every((c) => c.banStatus.status === 'unknown' || c.banStatus.status === 'not-banned')).toBe(true);
    expect(banStatus(FORMAT_DATA.bans, 'stealthy pursuer', '2v2', 'global', '2026-11-20')).toEqual({ status: 'unknown' });
    const earlyCheck = formatLegality(FORMAT_DATA, FORMAT_CATALOG, deck, '2v2', '2026-11-20').ruleCheck;
    expect(earlyCheck.banned).toEqual([]);
    expect(earlyCheck.notChecked).toContain('Ban list before Nov 23 unknown.'); // H-1422 E14
    // The "ban list couldn't load" reason is only for missing ban data, not for coverage.
    expect(earlyCheck.notChecked.join(' ')).not.toMatch(/couldn't load/);
  });

  it('SPEC-006 DECK-117 (H-720): zone targets come from the format data only ("/ 40", "/ 12", "/ 3", "/ 10"); none without data', () => {
    const rules = deckRulesOf(FORMAT_DATA, '2v2');
    expect(['legend', 'champion', 'main', 'battlefields', 'runes', 'sideboard'].map((z) => zoneTarget(rules, z as never))).toEqual([
      null,
      null,
      '40',
      '3',
      '12',
      '10',
    ]);
    expect(zoneTarget(null, 'main')).toBeNull();
    expect(deckRulesOf(null, 'standard')).toBeNull();
    expect(zoneTarget({ ...rules!, mainDeckSize: 25, mainDeckSizeMode: 'minimum' }, 'main')).toBe('25+');
  });

  it('SPEC-002 AC 36 / LEGAL-F08 (a), (c): Master Yi as Legend of a 2v2 deck: main verdict illegal, chip "Standard: legal"; the deck is not changed', () => {
    const deck = deckOf({ ...formatInput([{ name: 'Plain Spell', qty: 3 }]), legend: YI }, { format: '2v2' });
    const before = structuredClone(deck);
    const f = deckFormats(FORMAT_DATA, FORMAT_CATALOG, deck, deck.format, FORMAT_TODAY);
    expect(f.main.verdict).toBe('illegal');
    expect(f.main.ruleCheck.failed).toEqual([`${YI} is banned.`]);
    expect(f.chips.map((c) => c.text)).toEqual(['Standard: legal']);
    expect(deck).toEqual(before);
  });

  it('LEGAL-016 / LEGAL-019a (H-1119): on the live snapshot the 2v2 Rule check lists Master Yi, Wuju Bladesman (the Legend, H-1412 display name) as banned on 2026-11-28', () => {
    const live = catalogFromSnapshot(committedSnapshot as unknown as CardSnapshotFile)!;
    const deck = { ...FORMAT_DECK, format: '2v2' as const, legend: { cardKey: 'wuju bladesman', name: 'Wuju Bladesman', qty: 1 }, main: [], sideboard: [], runes: [], battlefields: [] };
    const f = deckFormats(FORMAT_DATA, live, deck, '2v2', FORMAT_TODAY);
    expect(f.main.ruleCheck.banned).toEqual([{ text: 'Master Yi, Wuju Bladesman, banned', zone: 'Legend', upcoming: false }]);
    expect(f.main.ruleCheck.failed).toContain('Master Yi, Wuju Bladesman is banned.');
  });
});
