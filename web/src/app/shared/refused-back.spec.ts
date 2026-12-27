import { Location } from '@angular/common';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { AppDialog } from './app-dialog';
import { resetDialogHistory } from './dialog-history';
import { confirmDialog } from './dialog/confirm-dialog';
import { watchRefusedBack } from './refused-back';
import { startRefusedBack } from './testing/refused-back';

/**
 * H-1970 (SPEC-006 DECK-120, AC 90): Back and Forward refused by a page's guard, with the real router, the real leave
 * question and Angular's fake Navigation API. A real browser is in e2e/refused-back-h1970.e2e.ts.
 */
@Component({ template: '' })
class Plain {}

@Component({ template: '' })
class Editor {
  private readonly dialog = inject(MatDialog);
  private leaves = 0;
  /** As the deck editor's: of two quick Backs only the last one asks. */
  async canLeave(): Promise<boolean> {
    const leave = ++this.leaves;
    await Promise.resolve();
    if (leave !== this.leaves) return false;
    return confirmDialog(this.dialog, { title: 'Discard changes?', confirm: 'Discard changes', cancel: 'Keep editing' });
  }
}

const DECK = '/decks/d1';
const EDIT = '/decks/d1/edit';
const FILTERED = '/decks/d1?q=ion&set=OGN';

let navigation: Navigation;
const location = () => TestBed.inject(Location);
const index = () => navigation.currentEntry!.index;
/** The addresses of the whole history. */
const entries = () => navigation.entries().map((e) => new URL(e.url!).pathname + new URL(e.url!).search);
const EDITOR_AT = 3; // the test module's own page comes before Decks
const questions = () => document.querySelectorAll('app-confirm-dialog').length;

async function tick(rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    TestBed.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}
async function answer(label: 'Keep editing' | 'Discard changes'): Promise<void> {
  expect(questions()).toBe(1);
  document.querySelector<HTMLElement>(label === 'Keep editing' ? 'app-confirm-dialog .cancel' : 'app-confirm-dialog .confirm')!.click();
  await tick();
  expect(questions()).toBe(0);
}

let y = 0;
/** The page stands at `at`. `restores`: where the browser scrolls to when it lands on that entry; nowhere if left out. Answers the app's scrolls. */
function scrolledTo(at: number, restores: Partial<Record<number, number>>): number[] {
  const scrolls: number[] = [];
  y = at;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => y);
  vi.spyOn(window, 'scrollTo').mockImplementation(((o: ScrollToOptions) => {
    expect(o.behavior).toBe('instant');
    y = o.top ?? y;
    scrolls.push(y);
  }) as never);
  const land = () => (y = restores[index()] ?? y);
  window.addEventListener('popstate', land);
  onTestFinished(() => window.removeEventListener('popstate', land));
  return scrolls;
}

/** Decks, a deck and its editor, one after the other. */
async function setup(): Promise<void> {
  resetDialogHistory();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'decks/:id/edit', component: Editor, canDeactivate: [(p: Editor) => p.canLeave()] },
        { path: '**', component: Plain },
      ]),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      { provide: MatDialog, useClass: AppDialog },
    ],
  });
  navigation = startRefusedBack();
  const h = await RouterTestingHarness.create('/decks');
  TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back
  await h.navigateByUrl(DECK);
  await h.navigateByUrl(EDIT);
}

describe('watchRefusedBack (H-1970, SPEC-006 DECK-120 / AC 90)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.inject(MatDialog).closeAll();
    resetDialogHistory();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('DECK-120 / SPEC-006 AC 90: "Keep editing" after Back leaves the history as it was; Back asks again, and Discard changes lands on the page before', async () => {
    await setup();
    const before = [entries(), index()];
    for (let i = 0; i < 2; i++) {
      location().back();
      await tick();
      await answer('Keep editing');
      expect([entries(), index()]).toEqual(before);
      expect([TestBed.inject(Router).url, location().path()]).toEqual([EDIT, EDIT]);
    }
    location().back();
    await tick();
    await answer('Discard changes');
    expect(TestBed.inject(Router).url).toBe(DECK);
    location().back();
    await tick();
    expect(TestBed.inject(Router).url).toBe('/decks');
  });

  it('SPEC-006 AC 90: an entry the page before wrote itself (filters in the address) and the state of both entries stay', async () => {
    await setup();
    location().back();
    await tick();
    await answer('Discard changes');
    location().replaceState(FILTERED, '', { mine: 1 }); // as Collection writes its search
    await TestBed.inject(Router).navigateByUrl(EDIT, { state: { steps: 2 } });
    location().back();
    await tick();
    await answer('Keep editing');
    expect(location().path()).toBe(EDIT);
    expect(location().getState()).toMatchObject({ steps: 2 });
    expect(entries().slice(1)).toEqual(['/decks', FILTERED, EDIT]);
    location().back();
    await tick();
    expect(location().getState()).toEqual({ mine: 1 });
    await answer('Discard changes');
    expect(TestBed.inject(Router).url).toBe(FILTERED);
  });

  it('SPEC-006 AC 90: two quick Backs ask once in the end; "Keep editing" goes back to where the first one started', async () => {
    for (const wait of [0, 1, 2, 8]) {
      TestBed.resetTestingModule();
      await setup();
      const before = [entries(), index()];
      location().historyGo(-1);
      await tick(wait);
      location().historyGo(-1);
      await tick(12);
      expect(index()).toBe(EDITOR_AT - 2);
      expect(questions()).toBeGreaterThan(0);
      // Without a pause the first question may still be under the second one: the way back closes it.
      [...document.querySelectorAll<HTMLElement>('app-confirm-dialog .cancel')].at(-1)!.click();
      await tick(12);
      expect([entries(), index()], `${wait} tasks between them`).toEqual(before);
      expect(location().path()).toBe(EDIT);
      expect(questions()).toBe(0);
    }
  });

  it('SPEC-006 AC 90: Forward out of the editor, and a jump over several entries, go back the same way', async () => {
    await setup();
    const router = TestBed.inject(Router);
    void router.navigateByUrl('/collection');
    await tick();
    await answer('Discard changes');
    location().back();
    await tick();
    expect(router.url).toBe(EDIT);
    const before = [entries(), index()];
    for (const by of [1, -2]) {
      location().historyGo(by);
      await tick();
      await answer('Keep editing');
      expect([entries(), index()]).toEqual(before);
    }
  });

  it('a link that is refused, also right after a refused Back, moves nothing', async () => {
    await setup();
    const before = [entries(), index()];
    location().back();
    await tick();
    await answer('Keep editing');
    const goes = vi.spyOn(location(), 'historyGo');
    void TestBed.inject(Router).navigateByUrl('/collection');
    await tick();
    await answer('Keep editing');
    expect(goes).not.toHaveBeenCalled();
    expect([entries(), index()]).toEqual(before);
  });

  it('Back that is not refused is left alone, and so is a Back quickly after the way back', async () => {
    await setup();
    const goes = vi.spyOn(location(), 'historyGo');
    location().back();
    await tick();
    document.querySelector<HTMLElement>('app-confirm-dialog .cancel')!.click();
    await vi.waitFor(() => expect(goes).toHaveBeenCalledTimes(1));
    location().back(); // before the browser is back on the editor
    await tick(12);
    await answer('Keep editing');
    expect([location().path(), index()]).toEqual([EDIT, EDITOR_AT]);
    goes.mockClear();
    location().back();
    await tick();
    await answer('Discard changes');
    location().back();
    await tick();
    expect([TestBed.inject(Router).url, index()]).toEqual(['/decks', EDITOR_AT - 2]);
    expect(goes).not.toHaveBeenCalled();
  });

  it('DECK-120 / SPEC-006 AC 90: "Keep editing" puts the page back where it was when the browser does not', async () => {
    await setup();
    const scrolls = scrolledTo(7158, { [EDITOR_AT - 1]: 0 });
    location().back();
    await tick();
    expect([y, scrolls]).toEqual([0, []]);
    await answer('Keep editing');
    expect([y, scrolls]).toEqual([7158, [7158]]);
  });

  it('DECK-120 / SPEC-006 AC 90: "Keep editing" scrolls nothing when the browser has put the page back itself', async () => {
    await setup();
    const scrolls = scrolledTo(7158, { [EDITOR_AT - 1]: 0, [EDITOR_AT]: 7158 });
    location().back();
    await tick();
    await answer('Keep editing');
    expect([y, scrolls]).toEqual([7158, []]);
  });

  it('DECK-120 / SPEC-006 AC 90: "Keep editing" scrolls nothing when the user has scrolled since the answer', async () => {
    await setup();
    const scrolls = scrolledTo(7158, { [EDITOR_AT - 1]: 0 });
    const go = location().historyGo.bind(location());
    const goes = vi.spyOn(location(), 'historyGo').mockImplementation((by) => {
      go(by);
      y = 300; // before the browser is back on the editor
    });
    location().back();
    await tick();
    await answer('Keep editing');
    expect(goes).toHaveBeenCalledTimes(1);
    expect([index(), y, scrolls]).toEqual([EDITOR_AT, 300, []]);
  });

  it('DECK-120 / SPEC-006 AC 90: a Back that is confirmed, and one that is not asked about, scroll nothing', async () => {
    await setup();
    const scrolls = scrolledTo(7158, { [EDITOR_AT - 1]: 0, [EDITOR_AT - 2]: 0 });
    location().back();
    await tick();
    await answer('Discard changes');
    expect([TestBed.inject(Router).url, y, scrolls]).toEqual([DECK, 0, []]);
    y = 500;
    location().back();
    await tick();
    expect([TestBed.inject(Router).url, y, scrolls]).toEqual(['/decks', 0, []]);
  });

  it('DECK-120 / SPEC-006 AC 90: two quick Backs, then "Keep editing": the page is where it was before the first', async () => {
    await setup();
    const scrolls = scrolledTo(7158, { [EDITOR_AT - 1]: 0, [EDITOR_AT - 2]: 0 });
    location().back();
    await tick();
    expect(y).toBe(0);
    location().back();
    await tick(12);
    expect(index()).toBe(EDITOR_AT - 2);
    [...document.querySelectorAll<HTMLElement>('app-confirm-dialog .cancel')].at(-1)!.click();
    await tick(12);
    expect([index(), questions()]).toEqual([EDITOR_AT, 0]);
    expect([y, scrolls]).toEqual([7158, [7158]]);
  });

  it('without the Navigation API it does nothing', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const listen = vi.spyOn(TestBed.inject(Router).events, 'subscribe');
    TestBed.runInInjectionContext(() => watchRefusedBack(undefined));
    expect(listen).not.toHaveBeenCalled();
  });
});
