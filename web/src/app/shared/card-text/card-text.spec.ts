/**
 * SPEC-022 SYM-001 to SYM-013, SYM-040 to SYM-043 (H-1790, H-1791, H-1792): card text on screen, with the symbols off
 * and on (made-up shapes, never the real art). `textContent` stands for what is copied and read; the layout needs a
 * browser (e2e/card-symbols-h1792.e2e.ts).
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import committedSnapshot from '../../../../../data/cards.json';
import type { CardSnapshotFile } from '../../core/cards/card-snapshot';
import { CARD_SYMBOLS, RIOT_SYMBOLS } from './card-symbols';
import { CardText } from './card-text';
import { TEST_ART, TEST_SYMBOLS } from './card-text-fixtures';
import { energyCircle } from './energy-circle';
import { KEYWORD_FILLS } from './keyword-colors';

const live = committedSnapshot as unknown as CardSnapshotFile;

function render(text: string | null, domains: readonly string[] | null | undefined, symbols: boolean): HTMLElement {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [symbols ? { provide: CARD_SYMBOLS, useValue: signal(TEST_SYMBOLS) } : { provide: RIOT_SYMBOLS, useValue: false }],
  });
  const fixture = TestBed.createComponent(CardText);
  fixture.componentRef.setInput('text', text);
  fixture.componentRef.setInput('domains', domains);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}
function renderCard(name: string, symbols: boolean): HTMLElement {
  const card = live.cards.find((c) => c.name === name)!;
  return render(card.text, card.domains, symbols);
}
const tags = (el: Element) => [...el.querySelectorAll<HTMLElement>('app-keyword-tag')];
const tag = (el: Element, label: string) => tags(el).find((t) => t.textContent!.startsWith(label))!;
/** A CSS color as jsdom reports it. */
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

describe('SPEC-022 card text on screen', () => {
  it('A1 / SYM-006 / SYM-031: Honeyfruit without symbols: joined tags, tokens as text, no marks, no hidden words', () => {
    const el = renderCard('Honeyfruit', false);
    expect(el.textContent).toBe(
      "This enters exhausted.\nReaction [T]: Add [A]. (Abilities that add resources can't be reacted to.)\n" +
        'Level 6 Reaction [T]: Add [1][A]. (Use this ability only while you have 6+ XP.)',
    );
    expect([...tag(el, 'Level 6').classList].sort()).toEqual(['joined', 'point']);
    expect(tags(el).filter((t) => t.classList.contains('after')).map((t) => t.textContent)).toEqual(['Reaction']);
    expect(el.querySelector('svg')).toBeNull();
    expect(el.querySelectorAll('.sr-zero')).toHaveLength(1); // the space between the joined tags
  });

  it('A1 / SYM-010 / SYM-011: Honeyfruit with symbols reads the words; the costs are outside the Add tag', () => {
    const el = renderCard('Honeyfruit', true);
    expect(el.textContent).toContain('Level 6 Reaction exhaust: Add 1 energy, 1 Power of any domain. (Use');
    expect(tag(el, 'Add').querySelector('app-card-symbol')).toBeNull();
  });

  it('A2 / SYM-005: Danger Zone: with symbols both costs are inside Repeat in one color; without, the token text is', () => {
    const repeat = tag(renderCard('Danger Zone', true), 'Repeat');
    expect(repeat.textContent).toBe('Repeat 1 energy, 1 Power of any domain');
    expect(repeat.querySelectorAll('svg')).toHaveLength(2);
    expect(repeat.querySelector('linearGradient')).toBeNull();
    const fills = [...repeat.querySelectorAll('path:not(.number)')].map((p) => p.getAttribute('fill'));
    expect(new Set(fills)).toEqual(new Set(['currentColor']));
    expect(tag(renderCard('Danger Zone', false), 'Repeat').textContent).toBe('Repeat [1][C]');
  });

  it('A3 / SYM-005: Baccai Witherclaw: the reminder costs are outside any tag, with symbols on and off', () => {
    expect(renderCard('Baccai Witherclaw', false).textContent).toMatch(/^Empower \[1\]\[A\]\[A\] \(\[1\]\[A\]\[A\]: Empower me\./);
    const on = renderCard('Baccai Witherclaw', true);
    expect(tag(on, 'Empower ').querySelectorAll('svg')).toHaveLength(3);
    expect([...on.querySelectorAll('app-symbol-run')].filter((r) => !r.closest('app-keyword-tag') && r.querySelectorAll('svg').length === 3)).toHaveLength(1);
    expect(on.textContent).toContain('Empowered Deathknell Channel 2 runes exhausted.');
  });

  it('A4 / SYM-007 / SYM-011 / SYM-012: Reckless Innovator copies each word once, each bullet on its own line, no brackets', () => {
    const lines = renderCard('Reckless Innovator', true).textContent!.split('\n');
    expect(lines[0]).toBe('Accelerate (You may pay 1 energy, 1 Chaos Power as an additional cost to have me enter ready.)');
    expect(lines.filter((l) => l.startsWith('- '))).toHaveLength(2);
    expect(lines.join('\n')).not.toMatch(/[[\]]/);
  });

  it('SYM-005 / SYM-004 (H-1791): Blighted Battleaxe has its cost in the Equip tag, its reminder outside; Akali, Brash has it outside Add', () => {
    const drawnOutside = (el: Element) => [...el.querySelectorAll('app-symbol-run')].filter((r) => !r.closest('app-keyword-tag')).map((r) => r.querySelectorAll('svg').length);
    const axe = renderCard('Blighted Battleaxe', true);
    expect(tag(axe, 'Equip').textContent).toBe('Equip 1 energy, 1 Fury Power');
    expect(drawnOutside(axe)).toEqual([2]);
    expect(tag(renderCard('Blighted Battleaxe', false), 'Equip').textContent).toBe('Equip [1][C]');
    const akali = renderCard('Akali, Brash', true);
    expect(tag(akali, 'Add').textContent).toBe('Add');
    expect(drawnOutside(akali)).toEqual([2]);
    expect(akali.textContent).toContain('Add 1 energy, 1 Power of any domain.\nThe second time');
  });

  it('A8 / SYM-001 / SYM-008: unknown tokens as typed, a new word grey, and markup stays text', () => {
    const el = render('[Q] [a] [>] [Newword] <b>x</b>', ['fury'], true);
    expect(el.textContent).toBe('[Q] [a] [>] Newword <b>x</b>');
    expect(el.querySelector('b')).toBeNull();
    expect(tags(el).map((t) => t.style.backgroundColor)).toEqual([rgb(KEYWORD_FILLS.other)]);
  });

  it('A12 / SYM-040 / SYM-041: the four groups have their fills, the value is inside, nothing is a control', () => {
    const el = render('[Hidden] [Shield 3] [Deflect] [Stun]', null, false);
    expect(tags(el).map((t) => [t.textContent, t.style.backgroundColor])).toEqual([
      ['Hidden', rgb(KEYWORD_FILLS.timing)],
      ['Shield 3', rgb(KEYWORD_FILLS.combat)],
      ['Deflect', rgb(KEYWORD_FILLS.ongoing)],
      ['Stun', rgb(KEYWORD_FILLS.other)],
    ]);
    expect(el.querySelector('button, a, [tabindex], [role]')).toBeNull();
  });

  it('A20 / SYM-004: [C] follows the open card; with no domain it stays text beside a drawn energy', () => {
    const drawn = (domains: readonly string[] | null | undefined) => render('Pay [1][C].', domains, true);
    expect(drawn(['calm']).textContent).toBe('Pay 1 energy, 1 Calm Power.');
    expect(drawn(['calm']).querySelector('.disc')!.getAttribute('fill')).toBe(TEST_ART.calm.disc);
    expect(drawn(null).textContent).toBe('Pay 1 energy, [C].');
    expect(drawn(undefined).querySelectorAll('svg')).toHaveLength(1);
  });

  it('SYM-003 / SYM-026: each number draws its own circle', () => {
    const numbers = [...render('[7] [12] [0]', null, true).querySelectorAll('.number')].map((p) => p.getAttribute('d'));
    expect(numbers).toEqual([7, 12, 0].map((n) => energyCircle(n).number));
  });

  it('Brief H-1791 §6: the marks touching a tag or symbol are kept on its line; the text is unchanged', () => {
    const source = 'Give it +[S]. If ([Empowered]), [T]: [Add] [A]/[C]; then draw.\n[Stun], — "[Hidden]"';
    const el = render(source, ['fury'], false);
    expect([...el.querySelectorAll('.keep')].map((k) => k.textContent)).toEqual(['+[S].', '(Empowered),', '[T]:', 'Add', '[A]/', '[C];', 'Stun,', '"Hidden"']);
    expect(el.textContent).toBe(source.replace(/\[(Empowered|Add|Stun|Hidden)\]/g, '$1'));
  });

  it('SYM-007: over all cards, the text on screen without symbols is the source with only the keyword brackets and marks gone', () => {
    TestBed.configureTestingModule({ providers: [{ provide: RIOT_SYMBOLS, useValue: false }] });
    const fixture = TestBed.createComponent(CardText);
    const plain = (s: string) => s.replace(/\[>>?\]/g, '').replace(/[[\]\s]/g, '');
    const cards = live.cards.filter((c) => c.text);
    expect(cards.length).toBeGreaterThan(1000);
    const problems = cards.filter((c) => {
      fixture.componentRef.setInput('text', c.text);
      fixture.componentRef.setInput('domains', c.domains);
      fixture.detectChanges();
      return plain((fixture.nativeElement as HTMLElement).textContent!) !== plain(c.text!);
    });
    expect(problems.map((c) => c.name)).toEqual([]);
  });

  it('SYM-010 / SYM-013: every drawing is hidden from screen readers and holds no text', () => {
    const svgs = [...render('[S] [T] [R] [A] [7]', null, true).querySelectorAll('svg')];
    expect(svgs).toHaveLength(5);
    expect(svgs.every((s) => s.getAttribute('aria-hidden') === 'true' && s.textContent!.trim() === '')).toBe(true);
  });

  it('SYM-025: any rune is the rainbow outside a tag, each drawing with its own gradients', () => {
    const el = render('[A][A]', null, true);
    const ids = [...el.querySelectorAll('linearGradient')].map((g) => g.id);
    expect(new Set(ids).size).toBe(4);
    expect(el.querySelector('path')!.getAttribute('fill')).toBe(`url(#${ids[0]})`);
    expect(el.querySelectorAll('stop')[0].getAttribute('stop-color')).toBe('#aa0000');
  });

  it('SYM-011: a comma right after a keyword or a symbol has no space before it, shown or hidden', () => {
    for (const symbols of [false, true]) {
      const keyword = render('[Empowered], deal 2', null, symbols);
      expect(keyword.textContent).toBe('Empowered, deal 2');
      expect(keyword.querySelector('.sr-zero')).toBeNull();
    }
    expect(render('Pay [1][C], [T], then draw 1.', ['fury'], true).textContent).toBe('Pay 1 energy, 1 Fury Power, exhaust, then draw 1.');
    const off = render('Pay [1][C], [T], then draw 1.', ['fury'], false);
    expect(off.textContent).toBe('Pay [1][C], [T], then draw 1.');
    expect(off.querySelector('.sr-zero')).toBeNull();
  });

  it('SYM-001: no text shows nothing', () => {
    expect(render(null, null, false).textContent).toBe('');
  });
});
