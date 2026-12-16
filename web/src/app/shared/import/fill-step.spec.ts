import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EMPTY } from 'rxjs';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { makeCatalog } from '../../core/decks/engine-fixtures';
import { NONE, deckPlace, folderPlace } from '../../core/copies';
import type { ImportFillPlan, PlacesInput } from '../../core/copies';
import { ION, ION_CATALOG, MAIN_BINDER, NO_LOCKS, NO_TAGS, ionFolders, ownedIon } from '../deck-detail/copies-fixtures';
import { ImportCommitter, resolveCollectionImport } from './collection-commit';
import { FILL_TEXT, type FillAnswer, type FillStep, fillSentence, fillStep, sameFillPlan } from './fill-step';
import { ImportDialog } from './import-dialog';
import { spokenText } from '../spoken-text';

/** H-960: SPEC-003 IMP-081 "Fill your decks?" step: its view (`fillStep`) and the step inside the import dialog. */

const JINX = 'deck-jinx';
const KENNEN = 'deck-kennen';
const input = (): PlacesInput => ({
  collection: ownedIon(),
  tags: NO_TAGS,
  folders: ionFolders({}),
  decks: [],
  locks: NO_LOCKS,
  catalog: ION_CATALOG,
});
/** IMP-081 AC 52's plan: Jinx Aggro takes 2, Kennen Tempo 1, all from Card Inbox. */
const ac52: ImportFillPlan = {
  taken: 3,
  decks: [
    { deckId: JINX, deckName: 'Jinx Aggro', taken: 2, moves: [{ cardKey: ION, copyKey: 'OGN-012', count: 2, from: NONE, to: deckPlace(JINX) }] },
    { deckId: KENNEN, deckName: 'Kennen Tempo', taken: 1, moves: [{ cardKey: ION, copyKey: 'OGN-012', count: 1, from: NONE, to: deckPlace(KENNEN) }] },
  ],
};

describe('H-960 SPEC-003 IMP-081 fill step view', () => {
  it('IMP-081 AC 52 (b): one group per deck in plan order, rows "<card>", "<n>" at the right and "From <place>" (v0.30, no "·"), and the total', () => {
    const step = fillStep(input(), ac52, 'add')!;
    expect(step.groups.map((g) => [g.deckName, g.rows.map((r) => `${r.card} | ${r.count} | ${r.from}`)])).toEqual([
      ['Jinx Aggro', ['Ion Arc | 2 | From Card Inbox']],
      ['Kennen Tempo', ['Ion Arc | 1 | From Card Inbox']],
    ]);
    expect(step.total).toBe('3 copies into 2 decks.');
  });

  it('IMP-081 (b), COPY-067 AC 26: copies from two places read "Card Inbox and Main binder" (take order); singular total', () => {
    const plan: ImportFillPlan = {
      taken: 2,
      decks: [
        {
          deckId: KENNEN,
          deckName: 'Kennen Tempo',
          taken: 2,
          moves: [
            { cardKey: ION, copyKey: 'OGN-012', count: 1, from: folderPlace(MAIN_BINDER), to: deckPlace(KENNEN) },
            { cardKey: ION, copyKey: 'OGN-012', count: 1, from: NONE, to: deckPlace(KENNEN) },
          ],
        },
      ],
    };
    const step = fillStep(input(), plan, 'replace')!;
    expect(step.groups[0].rows.map((r) => `${r.card} | ${r.count} | ${r.from}`)).toEqual(['Ion Arc | 2 | From Card Inbox and Main binder']);
    expect(step.total).toBe('2 copies into 1 deck.');
    expect(FILL_TEXT.fill[step.mode]).toBe('Replace and fill decks');
    expect(FILL_TEXT.skip[step.mode]).toBe('Replace without filling');
  });

  it('IMP-081 (a): a plan that moves nothing has no step', () => {
    expect(fillStep(input(), { decks: [], taken: 0 }, 'add')).toBeNull();
  });

  it('IMP-073 v0.21 deck sentence: "1 copy went into 1 deck." / "3 copies went into 2 decks."; nothing after a skip', () => {
    expect(fillSentence(ac52)).toBe(' 3 copies went into 2 decks.');
    expect(fillSentence({ taken: 1, decks: [ac52.decks[1]] })).toBe(' 1 copy went into 1 deck.');
    expect(fillSentence({ taken: 2, decks: [ac52.decks[0]] })).toBe(' 2 copies went into 1 deck.');
    expect(fillSentence(null)).toBe('');
  });

  it('IMP-081 (e): plans compare by every deck and move', () => {
    expect(sameFillPlan(ac52, structuredClone(ac52))).toBe(true);
    expect(sameFillPlan(ac52, { ...ac52, decks: [ac52.decks[1]], taken: 1 })).toBe(false);
  });
});

describe('H-960 SPEC-003 IMP-081 fill step in the import dialog (H-959 brief)', () => {
  type Fixture = ComponentFixture<ImportDialog>;
  const catalog = makeCatalog(['Lightning Rush', 'Gust']);
  const el = (f: Fixture): HTMLElement => f.nativeElement;
  async function settle(f: Fixture): Promise<void> {
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
    f.detectChanges();
  }
  const buttons = (f: Fixture) => Array.from(el(f).querySelectorAll<HTMLButtonElement>('mat-dialog-actions button'));
  const button = (f: Fixture, label: string) => buttons(f).find((b) => b.textContent?.trim() === label)!;

  /** A committer that shows the fill step for `step` and records each answer; `next` decides what happens after one. */
  function open(next: (answer: FillAnswer, ask: (note: object) => Promise<FillAnswer>) => Promise<'written' | 'cancelled' | 'again'>, mode: 'add' | 'replace' = 'add') {
    const close = vi.fn();
    const answers: FillAnswer[] = [];
    const step: FillStep = fillStep(input(), ac52, mode)!;
    const committer: ImportCommitter = {
      prepare: async (r) => ({ status: 'ok', resolved: resolveCollectionImport(r, catalog), catalog }),
      commit: async (_p, _m, hooks) => {
        let note = {};
        for (;;) {
          const a = await hooks!.askFill!(step, note);
          answers.push(a);
          const out = await next(a, (n) => hooks!.askFill!(step, n));
          if (out === 'again') {
            note = { changed: true };
            continue;
          }
          return { status: out };
        }
      },
    };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer } },
        { provide: MatDialogRef, useValue: { close, addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return { f, close, answers };
  }
  async function toFillStep(f: Fixture): Promise<void> {
    const box = el(f).querySelector('textarea')!;
    box.value = '3 Gust';
    box.dispatchEvent(new Event('input'));
    f.detectChanges();
    button(f, 'Continue').click();
    await settle(f);
    button(f, 'Add cards').click();
    await settle(f);
  }

  it('IMP-081 AC 52 (b), (c), (i): heading "Fill your decks?" focused, lede, total, deck groups as a labelled list with h4s; Back, Cancel, the skip and the primary in that order', async () => {
    const { f } = open(async () => 'written');
    document.body.appendChild(el(f));
    await toFillStep(f);
    const heading = el(f).querySelector<HTMLElement>('.fill-heading')!;
    expect(heading.textContent!.trim()).toBe('Fill your decks?');
    expect(document.activeElement).toBe(heading);
    expect(el(f).querySelector('.fill-lede')!.textContent!.trim()).toBe(
      'Short decks take free copies, oldest first.',
    );
    expect(el(f).querySelector('.fill-total')!.textContent!.trim()).toBe('3 copies into 2 decks.');
    const list = el(f).querySelector('ul.fill-decks')!;
    expect(list.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(Array.from(list.querySelectorAll('h4')).map((h) => h.textContent!.trim())).toEqual(['Jinx Aggro', 'Kennen Tempo']);
    expect(Array.from(list.querySelectorAll('.fill-rows li')).map((li) => spokenText(li))).toEqual([
      'Ion Arc, 2, from Card Inbox',
      'Ion Arc, 1, from Card Inbox',
    ]);
    expect(buttons(f).map((b) => b.textContent!.trim())).toEqual(['Back', 'Cancel', 'Add without filling', 'Add and fill decks']);
    expect(el(f).querySelector('.fill-changed')).toBeNull();
    el(f).remove();
  });

  it('IMP-081 AC 52 (c), (d): "Add and fill decks" answers fill; the pressed button shows "Saving…" and every action is disabled until the write ends; the dialog closes on written', async () => {
    let release!: () => void;
    const { f, close, answers } = open(() => new Promise((r) => (release = () => r('written'))));
    await toFillStep(f);
    button(f, 'Add and fill decks').click();
    await settle(f);
    expect(answers).toEqual(['fill']);
    expect(el(f).querySelector('.fill-accept')!.textContent!.trim()).toBe('Saving…');
    expect(buttons(f).every((b) => b.getAttribute('aria-disabled') === 'true')).toBe(true);
    el(f).querySelector<HTMLButtonElement>('.fill-skip')!.click(); // a second press does nothing
    expect(answers).toEqual(['fill']);
    release();
    await settle(f);
    expect(close).toHaveBeenCalledWith('committed');
  });

  it('IMP-081 AC 53 (c): "Add without filling" answers skip and shows "Saving…" on that button', async () => {
    let release!: () => void;
    const { f, answers } = open(() => new Promise((r) => (release = () => r('written'))));
    await toFillStep(f);
    button(f, 'Add without filling').click();
    await settle(f);
    expect(answers).toEqual(['skip']);
    expect(el(f).querySelector('.fill-skip')!.textContent!.trim()).toBe('Saving…');
    expect(el(f).querySelector('.fill-accept')!.textContent!.trim()).toBe('Add and fill decks');
    release();
    await settle(f);
  });

  it('IMP-081 AC 53 (c): Back answers back and returns to the review step ("Check the cards", the Add cards button)', async () => {
    const { f, close, answers } = open(async () => 'cancelled');
    await toFillStep(f);
    button(f, 'Back').click();
    await settle(f);
    expect(answers).toEqual(['back']);
    expect(el(f).querySelector('.fill-heading')).toBeNull();
    expect(el(f).querySelector('.review-heading')!.textContent!.trim()).toBe('Check the cards');
    expect(button(f, 'Add cards')).toBeTruthy();
    expect(close).not.toHaveBeenCalled();
  });

  it('IMP-081 AC 53 (c): closing the dialog on the step answers cancel (nothing is written)', async () => {
    const { f, answers } = open(async () => 'cancelled');
    await toFillStep(f);
    f.destroy();
    await new Promise((r) => setTimeout(r, 0));
    expect(answers).toEqual(['cancel']);
  });

  it('IMP-081 AC 57 (e): the step shown again after a plan change carries "Your decks changed. Check the plan and try again." in a status region, heading focused', async () => {
    let first = true;
    const { f, answers } = open(async () => {
      if (first) {
        first = false;
        return 'again';
      }
      return 'written';
    });
    document.body.appendChild(el(f));
    await toFillStep(f);
    button(f, 'Add and fill decks').click();
    await settle(f);
    expect(answers).toEqual(['fill']);
    const status = el(f).querySelector('.fill-status[role="status"]')!;
    expect(status.textContent!.trim()).toBe('Decks changed. Try again.');
    expect(document.activeElement).toBe(el(f).querySelector('.fill-heading'));
    expect(buttons(f).some((b) => b.getAttribute('aria-disabled') === 'true')).toBe(false);
    button(f, 'Add and fill decks').click();
    await settle(f);
    expect(answers).toEqual(['fill', 'fill']);
    el(f).remove();
  });

  it('IMP-081 (d), IMP-072: a failed write keeps the dialog on the step with the error as an alert', async () => {
    const close = vi.fn();
    const step = fillStep(input(), ac52, 'add')!;
    const committer: ImportCommitter = {
      prepare: async (r) => ({ status: 'ok', resolved: resolveCollectionImport(r, catalog), catalog }),
      commit: async (_p, _m, hooks) => {
        await hooks!.askFill!(step, {});
        const again = await hooks!.askFill!(step, { error: "Couldn't save your collection. It wasn't changed. Try again." });
        return again === 'cancel' ? { status: 'cancelled' } : { status: 'written' };
      },
    };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer } },
        { provide: MatDialogRef, useValue: { close, addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    await toFillStep(f);
    button(f, 'Add and fill decks').click();
    await settle(f);
    expect(el(f).querySelector('.fill-heading')).not.toBeNull();
    expect(el(f).querySelector('.fill-content .commit-error[role="alert"]')!.textContent).toContain("Couldn't save your collection.");
    expect(close).not.toHaveBeenCalled();
  });

  it('IMP-081 AC 55 (c): a Replace shows "Replace without filling" / "Replace and fill decks"', async () => {
    const { f } = open(async () => 'written', 'replace');
    await toFillStep(f);
    expect(buttons(f).map((b) => b.textContent!.trim())).toEqual(['Back', 'Cancel', 'Replace without filling', 'Replace and fill decks']);
  });
  it('H-985 / Brief H-959 §3: the card name in each fill-step row renders at font-weight 500; the row text reads "<card>, <n>, From <place>"', async () => {
    const { f } = open(async () => 'written');
    document.body.appendChild(el(f));
    await toFillStep(f);
    const rows = Array.from(el(f).querySelectorAll<HTMLElement>('.fill-rows li'));
    expect(rows.map((li) => spokenText(li))).toEqual(['Ion Arc, 2, from Card Inbox', 'Ion Arc, 1, from Card Inbox']);
    for (const li of rows) {
      const name = li.querySelector<HTMLElement>('.fill-card')!;
      expect(name.firstChild!.textContent).toBe('Ion Arc'); // then the in-flow hidden ", " (H-1219)
      expect(name.getAttribute('aria-hidden')).toBeNull();
      expect(getComputedStyle(name).fontWeight).toBe('500');
    }
    el(f).remove();
  });
});
