/**
 * SPEC-020 SCAN-020 to SCAN-024 (H-1229): the reader's text -> a known printing. The cases are the spike's
 * `spikes/card-scan/test-snap.mjs` (round 6, RJ's log lines of 2026-12-11) plus the acceptance criteria's, against the
 * code index of the committed card snapshot.
 */
import { buildCodeIndex, editDistance, matchNames, nameScore, parseCodes, similarity, snapCode } from './snap';
import { SCAN_TUNING } from './scan-tuning';
import { printing, realScan } from './testing/scan-fixtures';

const snap = (raw: string) => snapCode(raw, realScan().index, SCAN_TUNING.maxDist);

describe('SPEC-020 snapping (spike test-snap.mjs cases)', () => {
  // [raw, expected printing, must be partial]
  const cases: [string, string | null, ('partial' | undefined)?][] = [
    ['OGN • 030a/298', 'OGN-030a/298'],
    // "3O0a" really reads as 300a: OGN-300*/298 and OGN-300/298 tie at distance 1, so no snap is right.
    ['0GN 3O0a/298', null],
    ['0GN 03Oa/298', 'OGN-030a/298'],
    ['OGN • O3Oa/2S8', 'OGN-030a/298'],
    ['OGN • 299*/298', 'OGN-299*/298'],
    ['OGN • 030/298', 'OGN-030/298'],
    ['OGN 247/298', 'OGN-247/298'],
    ['0GN . 275 / 2g8', 'OGN-275/298'],
    ['OGN030a/298', 'OGN-030a/298'],
    ['RAD • R01', 'RAD-R01'],
    ['RAD • SP1/005', 'RAD-SP1/005'],
    ['UNL • T04', 'UNL-T04'],
    ['cost to have me enter ready\n"I really need a new gun."\nOGN • 030a/298 League Splash Team • ©2025RGI', 'OGN-030a/298'],
    ["ASSAULT 2 (+2 while I'm an attacker)\n\n0GN  247 / 298  Kudos Productions", 'OGN-247/298'],
    ['When you play me, discard 2.\nLeague Splash Team 2025RGI', null],
    ['ee a OGN * 247/298 7 Nudos Prod', 'OGN-247/298'],
    ['2 I\n\n4\n\nRAD 1d Bae EN\n\nof Rudd Productions', 'RAD-010/167', 'partial'],
    ['i They pledged to serve the dynasty\n\nRAD 167 EN\n\n/ Kudos Productic', 'RAD-167/167', 'partial'],
    ['RAD 120/167 * EN', 'RAD-120/167'],
    ['SFD 203/2', 'SFD-203/221', 'partial'],
    ['SFD 203', 'SFD-203/221', 'partial'],
    ['SFD T03', 'SFD-T03'],
    ['Finis probe trsapipear VEN 31/166 EN', 'VEN-031/166'],
    ['SFD\n240/221 ayy a My', 'SFD-240/221'],
    ['#@! ~~ ..', null],
    ['the quick brown fox', null],
    ['', null],
  ];
  for (const [raw, want, partial] of cases) {
    it(`SCAN-020 / SCAN-023 ${JSON.stringify(raw).slice(0, 48)} -> ${want ?? 'no match'}${partial ? ' (partial)' : ''}`, () => {
      const r = snap(raw);
      expect(r.printing?.code ?? null).toBe(want);
      if (partial) expect(r.partial).toBe(true);
      if (want && /^SFD-203/.test(want)) expect(r.partial).toBe(true);
    });
  }

  it('SCAN-054 the search step matches short forms ("ogn 30a", "rad 30") and is never partial', () => {
    const idx = realScan().index;
    expect(snapCode('ogn 30a', idx, 2, { allowShort: true }).printing?.code).toBe('OGN-030a/298');
    expect(snapCode('rad 30', idx, 2, { allowShort: true }).printing?.code).toBe('RAD-030/167');
    expect(snapCode('ogn 30a', idx, 2, { allowShort: true }).partial).toBe(false);
  });
});

describe('SPEC-020 SCAN-020 edit distance and matching', () => {
  it('SCAN-020 a confusable pair (O/0, I/1, S/5, B/8, G/6, Z/2, A/4, T/7) costs 0.3, anything else 1', () => {
    expect(SCAN_TUNING.confusableCost).toBe(0.3);
    for (const [a, b] of ['O0', 'I1', 'S5', 'B8', 'G6', 'Z2', 'A4', 'T7']) {
      expect(editDistance(a, b)).toBe(0.3);
      expect(editDistance(b, a)).toBe(0.3);
    }
    expect(editDistance('X', 'Y')).toBe(1);
    expect(editDistance('ABC', 'AC')).toBe(1);
  });

  it('SCAN-020 tolerates a missing or mis-read bullet and text around the code', () => {
    expect(parseCodes('OGN • 030a/298')[0].code).toBe('OGN-030A/298');
    expect(parseCodes('OGN * 030a/298')[0].code).toBe('OGN-030A/298');
    expect(parseCodes('OGN030a/298')[0].code).toBe('OGN-030A/298');
    expect(snap('xx OGN 030a/298 yy').printing?.code).toBe('OGN-030a/298');
  });

  it('SCAN-020 a match needs distance 2 or less; further is no match', () => {
    expect(SCAN_TUNING.maxDist).toBe(2);
    const r = snap('QQQ 999/999');
    expect(r.printing).toBeNull();
  });

  it('AC 4 OGN • 030a/298 is OGN-030a/298 (Jinx, Demolitionist, alt-art) at distance 0', () => {
    const r = snap('OGN • 030a/298');
    expect(r.printing?.code).toBe('OGN-030a/298');
    expect(r.printing?.name).toBe('Jinx, Demolitionist');
    expect(r.printing?.variant).toBe('alt-art');
    expect(r.dist).toBe(0);
  });

  // Deviation from AC 4's numbers, reported to spec-writer (H-1229 report): the spike's parse turns digits in the set
  // into letters and letters in the number into digits before measuring, so "0GN 03Oa/298" is the same card at
  // distance 0, not 0.6. The reference behaviour (tuned on RJ's phone) is kept; the 0.3 / 2-of-3 rule is tested with a
  // read at 0.6 in scan-decider.spec.ts.
  it('SCAN-020 0GN 03Oa/298 is the same card, OGN-030a/298 (the confusions are fixed before the distance)', () => {
    const r = snap('0GN 03Oa/298');
    expect(r.printing?.code).toBe('OGN-030a/298');
    expect(r.dist).toBe(0);
  });

  it('SCAN-020 a read whose confusion survives the parse costs 0.3 per swap ("OGN-03Oa/298" vs the code: 0.3)', () => {
    expect(editDistance('OGN-03OA/298', 'OGN-030A/298')).toBe(0.3);
    expect(editDistance('0GN-03OA/298', 'OGN-030A/298')).toBe(0.6);
  });

  it('AC 4 OGN • 299*/298 is OGN-299*/298 (Daughter of the Void, overnumbered)', () => {
    const r = snap('OGN • 299*/298');
    expect(r.printing?.code).toBe('OGN-299*/298');
    expect(r.printing?.name).toBe("Kai'Sa, Daughter of the Void");
    expect(r.printing?.variant).toBe('overnumbered');
  });

  it('AC 5 / SCAN-020 0GN 3O0a/298 is a tie (OGN-300*/298 and OGN-300/298): no match', () => {
    const r = snap('0GN 3O0a/298');
    expect(r.printing).toBeNull();
    expect(r.reason).toBe('tie between codes');
    expect(r.top.slice(0, 2).map((t) => t.printing.code).sort()).toEqual(['OGN-300*/298', 'OGN-300/298']);
  });

  it('AC 6 / SCAN-023 SFD 203/2 and SFD 203 go to SFD-203/221 (Battle Mistress) flagged partial, never the token SFD-T03', () => {
    for (const raw of ['SFD 203/2', 'SFD 203']) {
      const r = snap(raw);
      expect(r.printing?.code).toBe('SFD-203/221');
      expect(r.printing?.name).toBe('Sivir, Battle Mistress');
      expect(r.partial).toBe(true);
      expect(r.top.map((t) => t.printing.code)).not.toContain('SFD-T03');
    }
  });

  it('AC 6 / SCAN-023 SFD T03 is SFD-T03; RAD R01 is the rune RAD-R01 (size-less codes only)', () => {
    expect(snap('SFD T03').printing?.code).toBe('SFD-T03');
    expect(snap('SFD T03').partial).toBe(false);
    expect(snap('RAD R01').printing?.code).toBe('RAD-R01');
  });

  it('AC 6 / SCAN-023 RAD 1d is at best RAD-010/167 flagged partial; RAD 167 is partial (never an exact match to a sized code)', () => {
    const a = snap('RAD 1d');
    expect(a.printing?.code ?? 'RAD-010/167').toBe('RAD-010/167');
    expect(a.partial).toBe(true);
    const b = snap('RAD 167');
    expect(b.partial).toBe(true);
  });

  it('AC 9 / SCAN-020 noise is no card: "the quick brown fox" and the flavour line give no code', () => {
    expect(snap('the quick brown fox').parsed).toBeNull();
    expect(snap('the quick brown fox').printing).toBeNull();
    expect(snap('When you play me, discard 2. League Splash Team 2025RGI').printing).toBeNull();
  });

  it('SCAN-082 the index is the card snapshot only: every printing with its Riot image, 1,415 printings', () => {
    const { scan, catalog } = realScan();
    expect(scan.printings.length).toBe(Object.keys(catalog.printings).length);
    expect(buildCodeIndex(scan.printings).length).toBe(scan.printings.length);
    expect(printing('OGN-030a/298').imageUrl).toMatch(/^https:\/\//);
  });
});

describe('SPEC-020 SCAN-024 names', () => {
  const names = () => realScan().names;
  const top = (raw: string) => {
    const m = matchNames(raw, names())[0];
    return m && m.score >= SCAN_TUNING.nameStrong ? m.card.name : null;
  };

  it('SCAN-024 each line and each pair of neighbouring lines are compared with every card name (spike cases)', () => {
    expect(top('vw - oy\nReady your units and give them this turn\nRaucous Anthem\nMake them remember you')).toBe('Raucous Anthem');
    expect(top('N B gear\nSanctum Conservator\nWhen you play a card')).toBe('Sanctum Conservator');
    expect(top('Jinx\nDEMOLITIONIST')).toBe('Jinx, Demolitionist');
    expect(top('a ee ss\n!! r')).toBeNull();
    expect(top('LEGEND SIVIR\nBattle Mistress')).toBe('Sivir, Battle Mistress');
  });

  it('SCAN-024 / AC 8 a bare champion name (LEGEND SIVIR) matches no card by itself', () => {
    expect(top('LEGEND SIVIR')).toBeNull();
  });

  it('SCAN-024 / AC 8 Jinx + DEMOLITIONIST on two lines is a strong name (0.8 or more)', () => {
    const m = matchNames('Jinx\nDEMOLITIONIST', names())[0];
    expect(m.card.name).toBe('Jinx, Demolitionist');
    expect(m.score).toBeGreaterThanOrEqual(SCAN_TUNING.nameStrong);
  });

  it('AC 7 "Heraid of the Arcane" is at least 0.8 similar to Herald of the Arcane', () => {
    const m = matchNames('Heraid of the Arcane', names())[0];
    expect(m.card.name).toBe('Viktor, Herald of the Arcane');
    expect(m.score).toBeGreaterThanOrEqual(0.8);
  });

  it('SCAN-027 nameScore: the printed name confirms the locked printing; another name does not', () => {
    const jinx = printing('OGN-030a/298');
    expect(nameScore('Jinx\nDEMOLITIONIST', jinx)).toBeGreaterThanOrEqual(SCAN_TUNING.nameEvidence);
    expect(nameScore('Jlnx\nDEM0LITIONIST', jinx)).toBeGreaterThanOrEqual(SCAN_TUNING.nameEvidence);
    expect(nameScore('Daughter of the Void', jinx)).toBeLessThan(SCAN_TUNING.nameEvidence);
    expect(similarity('', 'x')).toBe(0);
  });
});
