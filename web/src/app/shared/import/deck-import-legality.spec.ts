/**
 * SPEC-006 Deck Import, section F (DECK-050…056, H-344): the review step shows SPEC-002 legality (H-194 engine and the
 * shipped `data/banlist.json` / `data/formats.json`), as of the user's local today, and never blocks Save. Card
 * attributes in the "complete data" catalog are invented test data (SPEC-001 does not provide them yet).
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import banlistJson from '../../../../../data/banlist.json';
import formatsJson from '../../../../../data/formats.json';
import { makeCard } from '../../core/decks/engine-fixtures';
import type { CollectionCatalogView } from '../../core/decks/types';
import { KENNEN_1, fixtureCards } from '../../core/legality/legality-fixtures';
import type { BanListFile, DeckInput, FormatsFile, LegalityData } from '../../core/legality/types';
import { RULE_CHECK_TEXT } from '../deck-detail/detail-view';
import { DECK_REVIEW_TEXT, type DeckReviewState, EMPTY_REVIEW_STATE, type PreparedDeck, carryReviewAnswers, prepareDeckImport, reviewDeck } from './deck-import';
import { DeckReview } from './deck-review';
import { parseCardText, sourceLines } from './parse-card-list';

const DATA: LegalityData = { bans: banlistJson as BanListFile, formats: formatsJson as FormatsFile };
const NOV_23 = new Date(2026, 10, 23);

/**
 * The SPEC-002 fixture cards as a browser catalog; `incomplete` drops every attribute SPEC-001 can't give yet from all
 * cards but the Legends (so the deck's domains are known and the other cards' missing domains are what is reported).
 */
function catalogView(incomplete = false): CollectionCatalogView {
  const view: CollectionCatalogView = { catalogVersion: '0.3+test', sets: [], cards: {}, printings: {} };
  for (const c of fixtureCards()) {
    const { card, printings } = makeCard({ name: c.name, category: c.category });
    view.cards[card.cardKey] = incomplete && c.category !== 'legend'
      ? card
      : { ...card, type: c.type, domains: c.domains, isChampionUnit: c.isChampionUnit, isSignature: c.isSignature, championTag: c.championTag };
    for (const p of printings) view.printings[p.printingId] = p;
  }
  return view;
}

function riotText(d: DeckInput, extraMain: string[] = []): string {
  const lines = (xs: DeckInput['main']) => xs.map((x) => `${x.qty} ${x.name}`);
  return [
    'Legend:',
    `1 ${d.legend}`,
    'Champion:',
    `1 ${d.chosenChampion}`,
    'Main Deck:',
    ...lines(d.main),
    ...extraMain,
    'Battlefields:',
    ...lines(d.battlefields),
    'Rune Pool:',
    ...lines(d.runes),
    'Sideboard:',
    ...lines(d.sideboard),
  ].join('\n');
}

const COMPLETE = catalogView();
const prep = (text: string, data: LegalityData | null = DATA, catalog = COMPLETE): PreparedDeck =>
  prepareDeckImport(parseCardText(text), sourceLines(text), catalog, data);
const review = (p: PreparedDeck, today = NOV_23, s: Partial<DeckReviewState> = {}) => reviewDeck(p, { ...EMPTY_REVIEW_STATE, ...s }, today);

describe('SPEC-006 Deck Import: legality in the review (DECK-050…056, H-344)', () => {
  it('DECK-050 / DECK-051 / AC 1: KENNEN_1 on Nov 23, 2026 is "Not legal in Standard", with LEGAL-016 messages and each ban "banned since"', () => {
    const r = review(prep(riotText(KENNEN_1)));
    const lg = r.legality!;
    expect(lg.result?.format).toBe('standard');
    expect(lg.result?.region).toBe('global');
    expect(lg.result?.asOf).toBe('2026-11-23');
    expect(lg.verdict).toBe('illegal');
    expect(lg.label).toBe('Not legal in Standard');
    expect(lg.failed).toEqual([
      'Nocturne, Horrifying is banned.',
      'Rhasa the Sunderer is banned.',
    ]);
    expect(lg.banned).toEqual([
      { text: 'Nocturne, Horrifying, banned since Nov 23, 2026', zone: 'Main Deck', waveName: 'Radiance ban list update', upcoming: false },
      { text: 'Rhasa the Sunderer, banned since Nov 23, 2026', zone: 'Main Deck', waveName: 'Radiance ban list update', upcoming: false },
    ]);
    for (const id of ['LEGAL-003', 'LEGAL-005', 'LEGAL-008', 'LEGAL-010', 'LEGAL-011', 'LEGAL-013']) {
      expect(lg.result!.rules.find((x) => x.ruleId === id)?.status, id).toBe('pass');
    }
    expect(r.canSave).toBe(true);
  });

  it('DECK-051: a deck legal as of today reads "Legal in Standard"', () => {
    const lg = review(prep(riotText(KENNEN_1)), new Date(2026, 10, 8)).legality!;
    expect(lg.verdict).toBe('legal');
    expect(lg.label).toBe('Legal in Standard');
    expect(lg.failed).toEqual([]);
    expect(lg.banned).toEqual([]);
  });

  it('DECK-050 / DECK-055 / AC 2: bans never block Save and the draft stores no verdict', () => {
    const r = review(prep(riotText(KENNEN_1)));
    expect(r.legality?.verdict).toBe('illegal');
    expect(r.canSave).toBe(true);
    expect(JSON.stringify(r.draft)).not.toMatch(/verdict|legality|banned/i);
  });

  it('DECK-055: the verdict is computed when shown, as of the day passed in (Nov 22 vs Nov 23)', () => {
    const p = prep(riotText(KENNEN_1));
    expect(review(p, new Date(2026, 10, 22)).legality?.verdict).toBe('legal');
    expect(review(p, NOV_23).legality?.verdict).toBe('illegal');
  });

  it('DECK-052 / AC 18: cards without domain data read "Not fully checked" with the reasons, never "Legal"', () => {
    const lg = review(prep(riotText(KENNEN_1), DATA, catalogView(true)), new Date(2026, 10, 8)).legality!;
    expect(lg.verdict).toBe('incomplete');
    expect(lg.label).toBe('Not fully checked');
    expect(lg.notChecked.some((n) => n.startsWith('Missing domain data for: '))).toBe(true);
    expect(lg.label).not.toMatch(/^Legal/);
  });

  it('DECK-052: without ban and format data the review reads "Not fully checked" and says the ban list could not load', () => {
    const r = review(prep(riotText(KENNEN_1), null));
    expect(r.legality).toMatchObject({ verdict: 'incomplete', label: 'Not fully checked', notChecked: [RULE_CHECK_TEXT.noBans], result: null });
    expect(r.canSave).toBe(true);
  });

  it('DECK-053: upcoming bans are info, "will be banned from Nov 23, 2026", and not failures', () => {
    const lg = review(prep(riotText(KENNEN_1)), new Date(2026, 10, 15)).legality!;
    expect(lg.banned).toEqual([
      { text: 'Nocturne, Horrifying, will be banned from Nov 23, 2026', zone: 'Main Deck', waveName: 'Radiance ban list update', upcoming: true },
      { text: 'Rhasa the Sunderer, will be banned from Nov 23, 2026', zone: 'Main Deck', waveName: 'Radiance ban list update', upcoming: true },
    ]);
    expect(lg.failed).toEqual([]);
    expect(lg.verdict).toBe('legal');
  });

  it('DECK-054: legality re-runs on every edit in review (removing a line changes it)', () => {
    const p = prep(riotText(KENNEN_1));
    const nocturne = p.lines.find((l) => l.card?.name === 'Nocturne, Horrifying')!.id;
    const before = review(p).legality!;
    const after = review(p, NOV_23, { removed: new Set([nocturne]) }).legality!;
    expect(before.banned.map((b) => b.text)).toContain('Nocturne, Horrifying, banned since Nov 23, 2026');
    expect(after.banned.map((b) => b.text)).not.toContain('Nocturne, Horrifying, banned since Nov 23, 2026');
    expect(after.result!.counts.main).toBe(37);
  });

  it('DECK-056: unresolved lines are left out of the check and counted ("1 unresolved card not checked")', () => {
    const one = review(prep(riotText(KENNEN_1, ['2 Lightning Rsh'])));
    expect(one.legality?.unresolved).toBe('1 unresolved card not checked');
    expect(one.legality?.result?.rules.find((x) => x.ruleId === 'LEGAL-019')?.status).toBe('pass');
    expect(one.legality?.failed.join(' ')).not.toContain('Lightning Rsh');
    expect(one.canSave).toBe(false);
    const two = review(prep(riotText(KENNEN_1, ['2 Lightning Rsh', '1 Not A Card'])));
    expect(two.legality?.unresolved).toBe(DECK_REVIEW_TEXT.unresolvedNotChecked(2));
    expect(two.legality?.unresolved).toBe('2 unresolved cards not checked');
  });

  it('DECK-050: nothing resolved yet → no legality block (SPEC-006 `legality: null`)', () => {
    expect(review(prep('3 Not A Card')).legality).toBeNull();
  });

  describe('DECK-034: the Chosen Champion picked for a list with sections and no Champion section', () => {
    const NOV_8 = new Date(2026, 10, 8); // no ban in force yet
    const CHAMPION = 'kennen storm of shuriken';
    /** KENNEN_1 (39 in main) without its Champion section and Last Rites (2), with other lines of the champion. */
    const list = (main: string[], sideboard: string[] = []) =>
      ['Legend:', `1 ${KENNEN_1.legend}`, 'Main Deck:']
        .concat(KENNEN_1.main.filter((x) => x.name !== 'Last Rites').map((x) => `${x.qty} ${x.name}`), main)
        .concat('Battlefields:', KENNEN_1.battlefields.map((x) => `${x.qty} ${x.name}`))
        .concat('Rune Pool:', KENNEN_1.runes.map((x) => `${x.qty} ${x.name}`), 'Sideboard:', sideboard)
        .join('\n');
    const state = (p: PreparedDeck, champion: string | null) => {
      const r = review(p, NOV_8, { champion });
      const own = r.draft.main.find((c) => c.cardKey === CHAMPION)?.qty ?? 0;
      return { main: r.byZone.main, champion: r.byZone.champion, own, failed: r.legality!.failed };
    };
    const NONE = 'Chosen Champion: 0 of 1';

    it('DECK-034 / DECK-030 / DECK-051: at 40 cards one copy moves from the Main Deck; another pick or "Leave empty" gives it back', () => {
      const p = prep(list(['3 Kennen, Storm of Shuriken']));
      expect(state(p, null)).toEqual({ main: 40, champion: 0, own: 3, failed: [NONE] });
      expect(state(p, CHAMPION)).toEqual({ main: 39, champion: 1, own: 2, failed: [] });
      expect(state(p, 'empty')).toEqual({ main: 40, champion: 0, own: 3, failed: [NONE] });
      // A champion that is not in the list has no copy to move: it is added.
      expect(state(p, 'riven broken blade')).toMatchObject({ main: 40, champion: 1, own: 3 });
      const line = review(p, NOV_8, { champion: CHAMPION }).lines.find((l) => l.name === 'Kennen, Storm of Shuriken')!;
      expect([line.zone, line.qty, line.movedToMain]).toEqual(['main', 3, 0]);
    });

    it('DECK-034: at 40 cards the only copy moves too, and no entry stays in the Main Deck', () => {
      const full = prep(list(['1 Kennen, Storm of Shuriken', '2 Last Rites']));
      expect(state(full, CHAMPION)).toEqual({ main: 39, champion: 1, own: 0, failed: [] });
      expect(review(full, NOV_8, { champion: CHAMPION }).draft.champion).toMatchObject({ cardKey: CHAMPION, qty: 1 });
    });

    it('DECK-034: at the copy limit, Sideboard copies counted, one copy moves from the Main Deck below 40 cards', () => {
      const p = prep(list(['1 Kennen, Storm of Shuriken'], ['2 Kennen, Storm of Shuriken']));
      expect(state(p, null)).toMatchObject({ main: 38, own: 1 });
      const picked = state(p, CHAMPION);
      expect(picked).toMatchObject({ main: 37, champion: 1, own: 0 });
      expect(picked.failed).toEqual(['Main Deck: 38 of 40']);
      expect(review(p, NOV_8, { champion: CHAMPION }).byZone.sideboard).toBe(2);
    });

    it('DECK-034: below 40 cards and the copy limit the pick adds a copy', () => {
      const p = prep(list(['2 Kennen, Storm of Shuriken']));
      expect(state(p, null)).toMatchObject({ main: 39, own: 2 });
      expect(state(p, CHAMPION)).toEqual({ main: 39, champion: 1, own: 2, failed: [] });
    });

    it('DECK-100 (b) / DECK-034: Back and Continue keep the pick, and the copy moves once', () => {
      const p = prep(list(['3 Kennen, Storm of Shuriken']));
      const back = { ...EMPTY_REVIEW_STATE, champion: CHAMPION };
      const again = prep(list(['3 Kennen, Storm of Shuriken'], ['1 Abandon']));
      const kept = carryReviewAnswers(p, back, again, NOV_8);
      expect(kept.champion).toBe(CHAMPION);
      expect(state(again, kept.champion)).toEqual({ main: 39, champion: 1, own: 2, failed: [] });
    });
  });

  describe('DECK-051 review step display', () => {
    let fixture: ComponentFixture<DeckReview>;
    const settleReview = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    async function render(today: Date): Promise<HTMLElement> {
      TestBed.configureTestingModule({ imports: [DeckReview] });
      const f: ComponentFixture<DeckReview> = TestBed.createComponent(DeckReview);
      fixture = f;
      f.componentRef.setInput('prepared', prep(riotText(KENNEN_1)));
      f.componentRef.setInput('today', () => today);
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();
      return f.nativeElement as HTMLElement;
    }

    it('DECK-051: shows Rule check with the verdict, the failed rules and the banned cards with zone and wave', async () => {
      const root = await render(NOV_23);
      const block = root.querySelector<HTMLElement>('section.legality-check')!;
      expect(block.getAttribute('aria-labelledby')).toBe('deck-review-legality');
      expect(block.querySelector('h3')?.textContent?.trim()).toBe('Rule check');
      expect(block.querySelector('.verdict')?.textContent?.trim()).toBe('Not legal in Standard');
      // H-1422 EDIT-C7: the details sit behind one closed "Problems" toggle, as in the deck editor.
      const toggle = block.querySelector<HTMLButtonElement>('button.legality-toggle')!;
      expect(toggle.textContent?.trim()).toBe('Problems');
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.getAttribute('aria-controls')).toBe('deck-review-problems');
      expect(block.querySelectorAll('h4')).toHaveLength(0);
      expect(block.querySelector('#deck-review-problems')).toBeNull();
      toggle.click();
      await settleReview();
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(block.querySelector('#deck-review-problems')).not.toBeNull();
      const subs = [...block.querySelectorAll('h4')].map((h) => h.textContent?.trim());
      expect(subs).toContain('Rules not met');
      expect(subs).toContain('Banned cards');
      const banned = [...block.querySelectorAll('ul.banned li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim());
      expect(banned).toEqual([
        'Nocturne, Horrifying, banned since Nov 23, 2026, Main Deck, Radiance ban list update',
        'Rhasa the Sunderer, banned since Nov 23, 2026, Main Deck, Radiance ban list update',
      ]);
      expect(root.querySelector('.blockers')?.textContent?.trim()).toBe('Ready to save.');
    });

    it('H-676 AC 42 / DECK-107: the review Rule check shows "Missing domain data for n cards" with the names behind "Show cards"', async () => {
      TestBed.configureTestingModule({ imports: [DeckReview] });
      const f: ComponentFixture<DeckReview> = TestBed.createComponent(DeckReview);
      f.componentRef.setInput('prepared', prep(riotText(KENNEN_1), DATA, catalogView(true)));
      f.componentRef.setInput('today', () => new Date(2026, 10, 8));
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();
      const root = f.nativeElement as HTMLElement;
      root.querySelector<HTMLButtonElement>('button.legality-toggle')!.click();
      f.detectChanges();
      const line = root.querySelector<HTMLElement>('section.legality-check ul.not-checked li')!;
      expect(line.textContent?.replace(/\s+/g, ' ').trim()).toMatch(/^Missing domain data for \d+ cards? Show cards$/);
      expect(line.textContent).not.toContain(':');
      const toggle = line.querySelector<HTMLButtonElement>('button')!;
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      toggle.click();
      f.detectChanges();
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(line.querySelectorAll('ul.names li').length).toBeGreaterThan(0);
    });

    it('DECK-053: an upcoming ban is listed with "will be banned from"', async () => {
      const root = await render(new Date(2026, 10, 15));
      expect(root.querySelector('.verdict')?.textContent?.trim()).toBe('Legal in Standard');
      root.querySelector<HTMLButtonElement>('button.legality-toggle')!.click();
      await settleReview();
      expect(root.querySelector('ul.banned li.upcoming')?.textContent).toContain('Nocturne, Horrifying, will be banned from Nov 23, 2026');
    });
  });
});
