import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EMPTY, Subject, of } from 'rxjs';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { makeCatalog } from '../../core/decks/engine-fixtures';
import { ImportCommitter, resolveCollectionImport } from './collection-commit';
import { type DeckImportCommitter, prepareDeckImport } from './deck-import';
import { IMPORT_DISCARD_KEEP, ImportDialog, REVIEW_TEXT } from './import-dialog';
import { preparedFromList } from './add-list';
import { sourceLines } from './parse-card-list';
import { fixtureF1 } from './testing/fixture-f1';
import { encodeTestDeckCode } from './testing/deck-code';

type Fixture = ComponentFixture<ImportDialog>;

/** RJ 2026-12-10: Add to your collection has no Upload file; the picker tests use Import deck, which keeps it. */
function setup(kind: 'collection' | 'deck' = 'collection'): Fixture {
  TestBed.configureTestingModule({
    imports: [ImportDialog],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: { kind } },
      { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY, updateSize: vi.fn() } },
    ],
  });
  const fixture = TestBed.createComponent(ImportDialog);
  fixture.detectChanges();
  return fixture;
}

/** The Import deck dialog sets its panel class and width on open (H-453). */
const deckRef = () => ({ close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY, updateSize: vi.fn() });

const el = (f: Fixture): HTMLElement => f.nativeElement;
const textarea = (f: Fixture) => el(f).querySelector('textarea')!;
/** The file line: Import deck's upload hint, or Add to your collection's "Loaded …" line under the box. */
const hint = (f: Fixture) =>
  (el(f).querySelector('.upload-hint') ?? [...el(f).querySelectorAll('.field-hint')].pop())!.textContent!.replace(/\s+/g, ' ').trim();
const alert = (f: Fixture) => el(f).querySelector('.error[role="alert"]')?.textContent?.trim();

/** Lets the file read settle, then renders. */
async function settle(f: Fixture): Promise<void> {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
  f.detectChanges();
}

async function pick(f: Fixture, file: File, wait = true): Promise<void> {
  const input = el(f).querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  if (wait) await settle(f);
}

/** Types into the box; `inputType` paste/drop goes through beforeinput like a browser. */
function type(f: Fixture, value: string, inputType = 'insertText', selectAll = false): void {
  const box = textarea(f);
  if (selectAll) box.setSelectionRange(0, box.value.length);
  else box.setSelectionRange(box.value.length, box.value.length);
  box.dispatchEvent(new InputEvent('beforeinput', { inputType }));
  box.value = value;
  box.dispatchEvent(new InputEvent('input', { inputType }));
  f.detectChanges();
}

/** A CSV file whose read resolves only when `release` is called. */
function slowCsv(name: string, content: string): { file: File; release: () => void } {
  const file = new File([content], name);
  let release!: () => void;
  const bytes = new TextEncoder().encode(content).buffer as ArrayBuffer;
  vi.spyOn(file, 'arrayBuffer').mockReturnValue(
    new Promise<ArrayBuffer>((resolve) => (release = () => resolve(bytes))),
  );
  return { file, release };
}

describe('ImportDialog dropped files', () => {
  function drop(f: Fixture, file: File): Event {
    const event = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files: [file] } });
    textarea(f).dispatchEvent(event);
    return event;
  }

  it('loads a file dropped on the text box through the upload path', async () => {
    const f = setup();
    const event = drop(f, new File(['Qty,Name\n2,Gust\n'], 'drop.csv'));
    expect(event.defaultPrevented).toBe(true);
    await settle(f);
    expect(textarea(f).value).toBe('2 Gust');
    expect(hint(f)).toBe('Loaded drop.csv');
  });

  it('rejects a dropped file the same way as a picked one', async () => {
    const f = setup();
    type(f, '2 Void Gate');
    drop(f, new File(['x'], 'old.xls'));
    await settle(f);
    expect(textarea(f).value).toBe('2 Void Gate');
    expect(alert(f)).toContain("Older .xls files aren't supported.");
  });

  it('loads a file handed over in the dialog data (dropped on the Import page)', async () => {
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: { kind: 'collection', file: new File(['3 Gust'], 'list.txt') },
        },
        { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    await settle(f);
    expect(textarea(f).value).toBe('3 Gust');
    expect(hint(f)).toBe('Loaded list.txt');
  });
});

describe('ImportDialog upload state', () => {
  it('writes the upload into the text box and shows the file name', async () => {
    const f = setup('deck');
    await pick(f, new File(['Qty,Name\n3,Gust\n'], 'my.csv'));
    expect(textarea(f).value).toBe('3 Gust');
    expect(hint(f)).toBe('Loaded my.csv');
    expect(el(f).querySelector('.totals')!.textContent).toContain('3');
  });

  it('leaves the text box unchanged when an upload is rejected, and clears the error on edit', async () => {
    const f = setup('deck');
    type(f, '2 Void Gate');
    await pick(f, new File(['x'], 'old.xls'));
    expect(textarea(f).value).toBe('2 Void Gate');
    expect(alert(f)).toContain('Use .xlsx or .csv.'); // H-1422 I10b (deck dialog)
    expect(hint(f)).not.toContain('Loaded');
    type(f, '2 Void Gate\n1 Gust');
    expect(alert(f)).toBeUndefined();
  });

  it('shows an error instead of "Loaded" when an upload has no lines', async () => {
    const f = setup('deck');
    await pick(f, new File(['Quantity,Card Name\n'], 'empty.csv'));
    expect(textarea(f).value).toBe('');
    expect(alert(f)).toContain('empty.csv has no lines to import.');
    expect(hint(f)).not.toContain('Loaded');
  });

  it('forgets the upload when the text box is emptied', async () => {
    const f = setup('deck');
    await pick(f, new File(['3,Gust\n'], 'my.csv'));
    type(f, '');
    expect(hint(f)).not.toContain('Loaded');
    type(f, `1 ${'A'.repeat(600)}`);
    expect(el(f).textContent).toContain('Line is longer than 500 characters.');
  });

  it('forgets the upload when a paste replaces the whole text, but not on a partial paste', async () => {
    const f = setup('deck');
    await pick(f, new File(['3,Gust\n'], 'my.csv'));
    type(f, '3 Gust\n1 Void Gate', 'insertFromPaste');
    expect(hint(f)).toBe('Loaded my.csv');
    type(f, `Main Deck:\n1 ${'A'.repeat(600)}`, 'insertFromPaste', true);
    expect(hint(f)).not.toContain('Loaded');
    // No longer an upload: the 500-char text limit applies, not the 2,000-char row limit.
    expect(el(f).textContent).toContain('Line is longer than 500 characters.');
  });

  it('applies only the latest file pick when reads overlap', async () => {
    const f = setup('deck');
    const slow = slowCsv('slow.csv', '5,Slow Card\n');
    const fast = slowCsv('fast.csv', '2,Fast Card\n');
    await pick(f, slow.file, false);
    await pick(f, fast.file, false);
    fast.release();
    await settle(f);
    slow.release();
    await settle(f);
    expect(textarea(f).value).toBe('2 Fast Card');
    expect(hint(f)).toBe('Loaded fast.csv');
  });
});

describe('ImportDialog review step (Owned Cards Import commit, H-158)', () => {
  const catalog = makeCatalog(['Lightning Rush', 'Gust']);
  function withCommitter(commit: ImportCommitter['commit']) {
    const close = vi.fn();
    const committer: ImportCommitter = {
      prepare: async (r) => ({ status: 'ok', resolved: resolveCollectionImport(r, catalog), catalog }),
      commit,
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
    return { f, close };
  }
  const click = (f: Fixture, label: string) =>
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button'))
      .find((b) => b.textContent?.trim() === label)!
      .click();

  it('IMP-049 / IMP-027: Continue shows what matched, the lines left out, and Add as the default; Back keeps the text', async () => {
    const commit = vi.fn();
    const { f } = withCommitter(commit);
    type(f, '3 Lightning Rush\n2 Gust\n1 Nothing Like It');
    click(f, 'Continue');
    await settle(f);
    expect(el(f).querySelector('.totals')!.textContent!.trim()).toBe('5 cards ready.');
    expect(el(f).querySelector('.left-out')!.textContent).toContain('Line 3: No card named "Nothing Like It" in the card data.');
    const radios = el(f).querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect(radios[0].checked).toBe(true);
    expect(el(f).textContent).toContain('Add cards');
    click(f, 'Back');
    await settle(f);
    expect(textarea(f).value).toBe('3 Lightning Rush\n2 Gust\n1 Nothing Like It');
    expect(commit).not.toHaveBeenCalled();
  });

  it('IMP-072: closes with "committed" only after a written commit; an error stays in the dialog', async () => {
    const commit = vi
      .fn<ImportCommitter['commit']>()
      .mockResolvedValueOnce({ status: 'error', message: 'Disk full.' })
      .mockResolvedValueOnce({ status: 'cancelled' })
      .mockResolvedValueOnce({ status: 'written' });
    const { f, close } = withCommitter(commit);
    type(f, '1 Gust');
    click(f, 'Continue');
    await settle(f);
    click(f, 'Add cards');
    await settle(f);
    expect(el(f).querySelector('.commit-error')!.textContent).toContain('Disk full.');
    expect(close).not.toHaveBeenCalled();
    click(f, 'Add cards');
    await settle(f);
    expect(close).not.toHaveBeenCalled();
    click(f, 'Add cards');
    await settle(f);
    expect(close).toHaveBeenCalledWith('committed');
    expect(commit).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'ok' }), 'add', expect.anything());
  });

  it('H-345 / IMP-072: while the commit runs the review button reads as disabled (aria-disabled) and a second press does nothing', async () => {
    let release!: () => void;
    const commit = vi.fn<ImportCommitter['commit']>(
      () => new Promise((resolve) => (release = () => resolve({ status: 'written' }))),
    );
    const { f } = withCommitter(commit);
    type(f, '1 Gust');
    click(f, 'Continue');
    await settle(f);
    const btn = el(f).querySelector<HTMLButtonElement>('button.commit')!;
    expect(btn.getAttribute('aria-disabled')).not.toBe('true');
    btn.click();
    await settle(f);
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    expect(btn.disabled).toBe(false); // stays focusable
    btn.click();
    expect(commit).toHaveBeenCalledTimes(1);
    release();
    await settle(f);
  });

  it('H-763 / IMP-049: each radio is named by its short label only, with no mode hints (C24); the group name is unchanged', async () => {
    const { f } = withCommitter(vi.fn());
    type(f, '1 Gust');
    click(f, 'Continue');
    await settle(f);
    const radios = el(f).querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect(radios[0].getAttribute('aria-label')).toBe('Add to your collection');
    expect(radios[1].getAttribute('aria-label')).toBe('Replace your collection');
    expect([radios[0].getAttribute('aria-describedby'), radios[1].getAttribute('aria-describedby')]).toEqual([null, null]);
    expect(el(f).querySelector('.mode-hint')).toBeNull();
    expect(el(f).textContent).not.toContain('Adds these copies');
    expect(el(f).textContent).not.toContain('becomes exactly this list');
    expect(el(f).querySelector('mat-radio-group')!.getAttribute('aria-label')).toBe('How to add them');
  });

  it('H-764 / IMP-050: choosing Replace keeps "Replace collection" and no busy state until the confirmation is answered yes', async () => {
    let confirmed!: () => void;
    let release!: () => void;
    const commit = vi.fn<ImportCommitter['commit']>(
      (_p, _m, hooks) =>
        new Promise((resolve) => {
          confirmed = () => hooks?.confirmed?.();
          release = () => resolve({ status: 'written' });
        }),
    );
    const { f } = withCommitter(commit);
    type(f, '1 Gust');
    click(f, 'Continue');
    await settle(f);
    el(f).querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click();
    await settle(f);
    const btn = el(f).querySelector<HTMLButtonElement>('button.commit')!;
    expect(btn.textContent!.trim()).toBe('Replace collection');
    btn.click();
    await settle(f);
    // the confirmation is open: the button behind it still reads as ready
    expect(btn.textContent!.trim()).toBe('Replace collection');
    expect(btn.getAttribute('aria-disabled')).not.toBe('true');
    confirmed();
    await settle(f);
    expect(btn.textContent!.trim()).toBe('Saving…');
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    release();
    await settle(f);
  });

  it('H-764 / IMP-050: a cancelled Replace never shows Saving… and the button stays usable', async () => {
    const commit = vi.fn<ImportCommitter['commit']>().mockResolvedValue({ status: 'cancelled' });
    const { f } = withCommitter(commit);
    type(f, '1 Gust');
    click(f, 'Continue');
    await settle(f);
    el(f).querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click();
    await settle(f);
    click(f, 'Replace collection');
    await settle(f);
    const btn = el(f).querySelector<HTMLButtonElement>('button.commit')!;
    expect(btn.textContent!.trim()).toBe('Replace collection');
    expect(btn.getAttribute('aria-disabled')).not.toBe('true');
  });

  it('H-677: while Continue prepares the review, the button reads aria-disabled, stays focusable, and a second press does nothing', async () => {
    let release!: () => void;
    const prepare = vi.fn<ImportCommitter['prepare']>(
      () => new Promise((resolve) => (release = () => resolve({ status: 'error', message: 'done' }))),
    );
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer: { prepare, commit: vi.fn() } } },
        { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    type(f, '1 Gust');
    const btn = Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Continue')!;
    btn.click();
    await settle(f);
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    expect(btn.disabled).toBe(false);
    btn.click();
    expect(prepare).toHaveBeenCalledTimes(1);
    release();
    await settle(f);
  });

  it('IMP-027: a list where nothing matches offers no commit', async () => {
    const { f } = withCommitter(vi.fn());
    type(f, '2 Nothing Like It');
    click(f, 'Continue');
    await settle(f);
    expect(alert(f)).toContain('None of these lines match a card.');
    expect(el(f).textContent).not.toContain('Add cards');
  });
});

describe('ImportDialog near-miss picks (H-272, SPEC-003 IMP-026…030, IMP-067, IMP-068)', () => {
  /** Lightning Rush at RAD 001/167, Kennen ×2, Gust. */
  function pickCatalog() {
    const c = makeCatalog(['Lightning Rush', 'Hextech Ray', 'Gust', 'Kennen, Heart of the Tempest', 'Kennen, Storm of Shuriken']);
    c.printings = {
      p_lr_001: {
        printingId: 'p_lr_001',
        cardKey: 'lightning rush',
        setCode: 'RAD',
        collectorNumber: '001/167',
        publicCode: null,
        rarity: null,
        variant: { kind: 'unknown', label: null, evidence: null },
        art: { thumbnailUrl: null, fullUrl: null, artist: null },
      },
    };
    return c;
  }
  function open(commit: ImportCommitter['commit'] = vi.fn<ImportCommitter['commit']>().mockResolvedValue({ status: 'written' })) {
    const catalog = pickCatalog();
    const close = vi.fn();
    const committer: ImportCommitter = {
      prepare: async (r) => ({ status: 'ok', resolved: resolveCollectionImport(r, catalog), catalog }),
      commit,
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
    return { f, close, commit };
  }
  const buttonNamed = (f: Fixture, label: string) =>
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === label);
  async function continueWith(f: Fixture, text: string) {
    type(f, text);
    buttonNamed(f, 'Continue')!.click();
    await settle(f);
  }
  /** The radio inputs of pick line `i`, by their label text. */
  const choices = (f: Fixture, i: number) =>
    Array.from(el(f).querySelectorAll<HTMLElement>(`li[data-pick="${i}"] mat-radio-button`)).map((b) => ({
      label: b.textContent!.replace(/\s+/g, ' ').trim(),
      input: b.querySelector<HTMLInputElement>('input[type="radio"]')!,
    }));
  async function choose(f: Fixture, i: number, label: string) {
    choices(f, i)
      .find((c) => c.label.startsWith(label))!
      .input.click();
    await settle(f);
  }
  const ready = (f: Fixture) => el(f).querySelector('.totals')!.textContent!.trim();

  it('AC 5 / IMP-026 / IMP-027 / IMP-028: a typo lists its best match, nothing counts until it is picked, then Add imports it', async () => {
    const { f, close, commit } = open();
    await continueWith(f, '3 Lightnig Rush');
    const line = el(f).querySelector('li[data-pick="0"]')!;
    expect(line.textContent).toContain('Line 1: No card is named "Lightnig Rush". Pick the card you meant.');
    expect(choices(f, 0).map((c) => c.label)).toEqual(['Lightning Rush (best match)', 'Leave it out']);
    // pre-selected is a mark, not a pick (IMP-027): "Leave it out" is checked and nothing is counted
    expect(choices(f, 0)[1].input.checked).toBe(true);
    expect(ready(f)).toBe('Nothing to add yet. Pick a card for a line below.');
    expect(buttonNamed(f, 'Add cards')).toBeUndefined();
    await choose(f, 0, 'Lightning Rush');
    expect(ready(f)).toBe('3 cards ready.');
    buttonNamed(f, 'Add cards')!.click();
    await settle(f);
    expect(commit).toHaveBeenCalledTimes(1);
    const [prepared, mode] = vi.mocked(commit).mock.calls[0];
    expect(mode).toBe('add');
    expect(prepared.resolved.cards).toEqual({ 'lightning rush': { quantity: 3, byPrinting: {} } });
    expect(close).toHaveBeenCalledWith('committed');
  });

  it('IMP-027: "Leave it out" takes a pick back (removal); choosing the same card twice counts once', async () => {
    const { f, commit } = open();
    await continueWith(f, '1 Gust\n3 Lightnig Rush');
    expect(ready(f)).toBe('1 card ready.');
    await choose(f, 0, 'Lightning Rush');
    await choose(f, 0, 'Lightning Rush'); // double press
    expect(ready(f)).toBe('4 cards ready.');
    await choose(f, 0, 'Leave it out');
    expect(ready(f)).toBe('1 card ready.');
    buttonNamed(f, 'Add cards')!.click();
    await settle(f);
    expect(vi.mocked(commit).mock.calls[0][0].resolved.cards).toEqual({ gust: { quantity: 1, byPrinting: {} } });
  });

  it('IMP-028: "Use all best matches" picks every pre-selected suggestion in one action, keeps other picks, then goes away', async () => {
    const { f } = open();
    await continueWith(f, '3 Lightnig Rush\n2 Hextek Rai\n1 Hextech Rayy');
    expect(choices(f, 1).map((c) => c.label)).toEqual(['Hextech Ray', 'Leave it out']); // low: never marked
    buttonNamed(f, 'Use all best matches')!.click();
    await settle(f);
    expect(choices(f, 0)[0].input.checked).toBe(true);
    expect(choices(f, 1)[1].input.checked).toBe(true); // the low one is not picked
    expect(choices(f, 2)[0].input.checked).toBe(true);
    expect(ready(f)).toBe('4 cards ready.');
    expect(buttonNamed(f, 'Use all best matches')).toBeUndefined();
    expect(document.activeElement?.classList.contains('pick-heading')).toBe(true);
  });

  it('AC 7 / IMP-029: Kennen lists both Kennen cards, none marked; the group is named by its line', async () => {
    const { f } = open();
    await continueWith(f, '1 Kennen');
    expect(choices(f, 0).map((c) => c.label)).toEqual([
      'Kennen, Heart of the Tempest',
      'Kennen, Storm of Shuriken',
      'Leave it out',
    ]);
    const group = el(f).querySelector('li[data-pick="0"] mat-radio-group')!;
    const label = el(f).querySelector(`#${group.getAttribute('aria-labelledby')}`)!.textContent!;
    expect(label).toContain('Line 1: "Kennen" matches more than one card. Pick one.');
    expect(buttonNamed(f, 'Use all best matches')).toBeUndefined();
    await choose(f, 0, 'Kennen, Storm of Shuriken');
    expect(ready(f)).toBe('1 card ready.');
  });

  it('IMP-068 (b) in the dialog (hypothetical ids; AC 31 on F1: collection-import-f1.spec.ts): code and name disagree; picking the code\'s card commits its printing', async () => {
    const { f, commit } = open();
    await continueWith(f, '3 Hextech Ray RAD 001/167');
    expect(el(f).querySelector('li[data-pick="0"]')!.textContent).toContain(
      'RAD 001/167 is Lightning Rush, but the line says Hextech Ray. Pick one.',
    );
    expect(choices(f, 0).map((c) => c.label)).toEqual(['Lightning Rush', 'Hextech Ray', 'Leave it out']);
    await choose(f, 0, 'Lightning Rush');
    buttonNamed(f, 'Add cards')!.click();
    await settle(f);
    expect(vi.mocked(commit).mock.calls[0][0].resolved.cards).toEqual({
      'lightning rush': { quantity: 3, byPrinting: { p_lr_001: 3 } },
    });
  });

  it('AC 8 / IMP-030: an unknown card has no choices and stays in the left-out list', async () => {
    const { f } = open();
    await continueWith(f, '1 Gust\n2 Totally Fake Card');
    expect(el(f).querySelector('.to-pick')).toBeNull();
    expect(el(f).querySelector('.left-out')!.textContent).toContain('Line 2: No card named "Totally Fake Card" in the card data.');
  });

  it('IMP-027: Back drops the picks; the next review starts with nothing picked', async () => {
    const { f } = open();
    await continueWith(f, '3 Lightnig Rush');
    await choose(f, 0, 'Lightning Rush');
    buttonNamed(f, 'Back')!.click();
    await settle(f);
    buttonNamed(f, 'Continue')!.click();
    await settle(f);
    expect(choices(f, 0)[1].input.checked).toBe(true);
    expect(ready(f)).toBe('Nothing to add yet. Pick a card for a line below.');
  });

  it('IMP-072: while the commit runs a pick change does nothing', async () => {
    let release!: () => void;
    const commit = vi.fn<ImportCommitter['commit']>(() => new Promise((r) => (release = () => r({ status: 'written' }))));
    const { f } = open(commit);
    await continueWith(f, '3 Lightnig Rush');
    await choose(f, 0, 'Lightning Rush');
    buttonNamed(f, 'Add cards')!.click();
    await settle(f);
    await choose(f, 0, 'Leave it out');
    expect(ready(f)).toBe('3 cards ready.');
    release();
    await settle(f);
  });
});

describe('ImportDialog Deck Import focus (H-450, critique H-341 finding 2)', () => {
  const catalog = makeCatalog([{ name: 'Gust', category: 'spell' }]);
  function deckDialog() {
    const deckCommitter: DeckImportCommitter = {
      prepare: async (r, text) => prepareDeckImport(r, sourceLines(text), catalog),
      commit: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'deck', deckCommitter } },
        { provide: MatDialogRef, useValue: deckRef() },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return f;
  }
  const button = (f: Fixture, label: string) =>
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === label)!;

  it('H-450 / DECK-003: Continue focuses "Check the deck"; Back focuses the Card list, never <body>', async () => {
    const f = deckDialog();
    type(f, 'Main Deck:\n3 Gust');
    button(f, 'Continue').focus();
    button(f, 'Continue').click();
    await settle(f);
    expect(el(f).querySelector('app-deck-review')).not.toBeNull();
    expect(document.activeElement?.textContent?.trim()).toBe('Check the deck');

    button(f, 'Back').click();
    await settle(f);
    expect(document.activeElement).toBe(textarea(f));
    expect(textarea(f).value).toBe('Main Deck:\n3 Gust');
  });
});

describe('ImportDialog Deck Import Save state (H-451, critique H-341 finding 3)', () => {
  const catalog = makeCatalog([
    { name: 'Gust', category: 'spell' },
    { name: 'Varrow, Ember Warden', category: 'legend' },
    { name: 'Varrow, Ashen Blade', category: 'champion' },
  ]);
  function deckDialog() {
    const commit = vi.fn<DeckImportCommitter['commit']>().mockResolvedValue({ status: 'written' });
    const deckCommitter: DeckImportCommitter = {
      prepare: async (r, text) => prepareDeckImport(r, sourceLines(text), catalog),
      commit,
    };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'deck', deckCommitter } },
        { provide: MatDialogRef, useValue: deckRef() },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return { f, commit };
  }
  const button = (f: Fixture, label: string) =>
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === label)!;

  it('H-451 / DECK-038 / DECK-041: blocked Save looks disabled, stays focusable, is described by the status; a press focuses the first open item', async () => {
    const { f, commit } = deckDialog();
    type(f, 'Legend:\n1 Varrow, Ember Warden\nChampion:\n1 Varrow, Ashen Blade\nMain Deck:\n3 Gust\n2 Not A Card');
    button(f, 'Continue').click();
    await settle(f);
    const save = button(f, 'Save deck');
    expect(save.disabled).toBe(false); // focusable (disabledInteractive)
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(save.classList).toContain('mat-mdc-button-disabled');
    expect(save.getAttribute('aria-describedby')).toBe('deck-review-status');
    expect(document.getElementById('deck-review-status')!.textContent).toContain('1 card needs attention');

    save.focus();
    save.click();
    await settle(f);
    expect(commit).not.toHaveBeenCalled();
    expect(document.activeElement?.closest('ul.attention')).not.toBeNull();
  });

  it('H-451 / DECK-098: once nothing blocks, Save is enabled and saves', async () => {
    const { f, commit } = deckDialog();
    type(f, 'Legend:\n1 Varrow, Ember Warden\nChampion:\n1 Varrow, Ashen Blade\nMain Deck:\n3 Gust');
    button(f, 'Continue').click();
    await settle(f);
    const save = button(f, 'Save deck');
    expect(save.getAttribute('aria-disabled')).not.toBe('true');
    expect(document.getElementById('deck-review-status')!.textContent!.trim()).toBe('Ready to save.');
    save.click();
    await settle(f);
    expect(commit).toHaveBeenCalledTimes(1);
  });
});

describe('ImportDialog Import deck layout (H-453, critique H-341 findings 15, 16)', () => {
  it('H-453 / DECK-001 / OWN-163: the Import deck dialog gets the tall phone sheet panel and a 720px (45rem) width', () => {
    const ref = deckRef();
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'deck' } },
        { provide: MatDialogRef, useValue: ref },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    expect(ref.addPanelClass).toHaveBeenCalledWith('import-deck-panel');
    expect(ref.updateSize).toHaveBeenCalledWith('45rem');
    expect(el(f).classList).toContain('deck-dialog');
  });

  it('H-453 / H-773 COLL-094 / RJ 2026-12-10: Add to your collection adds no import panel and keeps its own width', () => {
    const ref = deckRef();
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection' } },
        { provide: MatDialogRef, useValue: ref },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    // RJ 2026-12-10: the phone sheet every form dialog is (TALL_SHEET_PANEL from its opener), not the import panel.
    expect(ref.addPanelClass).not.toHaveBeenCalled();
    expect(ref.updateSize).not.toHaveBeenCalled();
    expect(el(f).classList).not.toContain('deck-dialog');
  });

  it('RJ 2026-12-10: Add to your collection has no Upload file, no lede (C23), and labels its box above it', () => {
    const f = setup();
    expect(el(f).querySelector('input[type="file"]')).toBeNull();
    expect([...el(f).querySelectorAll('button')].some((b) => b.textContent?.includes('Upload file'))).toBe(false);
    expect(el(f).querySelector('.lede')).toBeNull();
    const label = el(f).querySelector<HTMLLabelElement>('label.field-label')!;
    expect([label.textContent!.trim(), label.htmlFor]).toEqual(['Card list', textarea(f).id]);
    expect(textarea(f).getAttribute('aria-describedby')).toBe('import-format-hint');
  });

  it('DECK-001 / DECK-099: Import deck counts a "Rune Pool:" section as "Runes", as its review does', () => {
    const f = setup('deck');
    type(f, 'Main Deck:\n3 Gust\nRune Pool:\n9 Calm Rune');
    expect([...el(f).querySelectorAll('.sections span')].map((s) => s.textContent!.trim())).toEqual(['Main Deck 3', 'Runes 9']);
  });

  it('Import deck keeps Upload file', () => {
    const f = setup('deck');
    expect(el(f).querySelector('input[type="file"]')).not.toBeNull();
  });
});

describe('ImportDialog Owned Cards review focus (H-469, Validation H-450)', () => {
  it('H-469 / IMP-049: Continue focuses the review\'s first heading "Check the cards" (tabindex -1), never <body>', async () => {
    const catalog = makeCatalog(['Gust']);
    const committer: ImportCommitter = {
      prepare: async (r) => ({ status: 'ok', resolved: resolveCollectionImport(r, catalog), catalog }),
      commit: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer } },
        { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    type(f, '2 Gust');
    const cont = Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Continue')!;
    cont.focus();
    cont.click();
    await settle(f);
    const heading = el(f).querySelector<HTMLElement>('h3.review-heading')!;
    expect(heading.textContent!.trim()).toBe('Check the cards');
    expect(heading.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(heading);
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe('ImportDialog Deck Import Back keeps answers (H-480, DECK-100…102)', () => {
  const catalog = makeCatalog([
    { name: 'Varrow, Ember Warden', category: 'legend' },
    { name: 'Varrow, Ashen Blade', category: 'champion' },
    { name: 'Gust', category: 'spell' },
    { name: 'Flashfire', category: 'unknown' },
  ]);
  const LIST = ['2 Flashfire', 'Legend:', '1 Varrow, Ember Warden', 'Champion:', '1 Varrow, Ashen Blade', 'Main Deck:', '3 Gust'];
  function deckDialog() {
    const commit = vi.fn<DeckImportCommitter['commit']>().mockResolvedValue({ status: 'written' });
    const deckCommitter: DeckImportCommitter = {
      prepare: async (r, text) => prepareDeckImport(r, sourceLines(text), catalog),
      commit,
    };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'deck', deckCommitter } },
        { provide: MatDialogRef, useValue: deckRef() },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return { f, commit };
  }
  const button = (f: Fixture, label: string) =>
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === label)!;
  async function answerZone(f: Fixture, label: string): Promise<void> {
    el(f).querySelector<HTMLElement>('mat-select.pick-zone .mat-mdc-select-trigger')!.click();
    await settle(f);
    Array.from(document.querySelectorAll<HTMLElement>('mat-option')).find((o) => o.textContent?.trim() === label)!.click();
    await settle(f);
  }
  async function continueWith(f: Fixture, text: string): Promise<void> {
    type(f, text);
    button(f, 'Continue').click();
    await settle(f);
  }
  const sectionOf = (f: Fixture, name: string) =>
    Array.from(el(f).querySelectorAll('ul.inferred li'))
      .find((li) => li.textContent?.includes(name))
      ?.querySelector('mat-select .mat-mdc-select-value')
      ?.textContent?.trim();

  it('DECK-100 / AC 34: answer a zone question, Back, edit a different line, Continue: the answer is still set', async () => {
    const { f, commit } = deckDialog();
    await continueWith(f, LIST.join('\n'));
    expect(el(f).querySelectorAll('mat-select.pick-zone')).toHaveLength(1);
    await answerZone(f, 'Sideboard');
    expect(el(f).querySelector('mat-select.pick-zone')).toBeNull();

    button(f, 'Back').click();
    await settle(f);
    await continueWith(f, [...LIST.slice(0, -1), '4 Gust'].join('\n'));
    expect(el(f).querySelector('mat-select.pick-zone')).toBeNull();
    expect(sectionOf(f, 'Flashfire')).toBe('Sideboard');
    expect(document.getElementById('deck-review-status')!.textContent!.trim()).toBe('Ready to save.');
    button(f, 'Save deck').click();
    await settle(f);
    const draft = commit.mock.calls[0][1].draft;
    expect(draft.sideboard).toEqual([{ cardKey: 'flashfire', name: 'Flashfire', qty: 2 }]);
    expect(draft.main).toEqual([{ cardKey: 'gust', name: 'Gust', qty: 4 }]);
  });

  it('DECK-100 / AC 36: editing the answered line asks its question again', async () => {
    const { f } = deckDialog();
    await continueWith(f, LIST.join('\n'));
    await answerZone(f, 'Sideboard');
    button(f, 'Back').click();
    await settle(f);
    await continueWith(f, ['3 Flashfire', ...LIST.slice(1)].join('\n'));
    expect(el(f).querySelectorAll('.question.open mat-select.pick-zone')).toHaveLength(1);
    expect(document.getElementById('deck-review-status')!.textContent).toContain('1 question to answer');
  });

  it('DECK-100 (c) / DECK-041: a removed line stays removed after Back and Continue with no edit', async () => {
    const { f } = deckDialog();
    await continueWith(f, [...LIST, '2 Not A Card'].join('\n'));
    await answerZone(f, 'Main Deck');
    el(f).querySelector<HTMLButtonElement>('ul.attention button.remove')!.click();
    await settle(f);
    expect(el(f).querySelector('ul.attention')).toBeNull();
    button(f, 'Back').click();
    await settle(f);
    button(f, 'Continue').click();
    await settle(f);
    expect(el(f).querySelector('ul.attention')).toBeNull();
    expect(el(f).querySelector('.removed-note')!.textContent).toContain('line 8 (Not A Card)');
    expect(document.getElementById('deck-review-status')!.textContent!.trim()).toBe('Ready to save.');
  });

  it('DECK-102: a new dialog starts with no answers (nothing is kept after the dialog closes)', async () => {
    const first = deckDialog();
    await continueWith(first.f, LIST.join('\n'));
    await answerZone(first.f, 'Sideboard');
    first.f.destroy();
    TestBed.resetTestingModule();
    const { f } = deckDialog();
    await continueWith(f, LIST.join('\n'));
    expect(el(f).querySelectorAll('.question.open mat-select.pick-zone')).toHaveLength(1);
  });
});

describe('SPEC-003 AC 22 format line and override in both dialogs (IMP-012, IMP-013; H-1149)', () => {
  const README =
    'CIAAAAAAAAAQCAAAA4AACAIAABMQAAILAAAAICIMDMOVOX3AM5UHIAIDAAACO6XYAEAQKAAABX3QDGACUABKIAQAAEBQAAAWDBOQCAQAABMHE';
  const line = (f: Fixture) => el(f).querySelector('.format-text')?.textContent?.replace(/\s+/g, ' ').trim();
  const change = (f: Fixture) => el(f).querySelector<HTMLButtonElement>('.format-change');
  const items = () => [...document.querySelectorAll<HTMLElement>('.format-menu [role="menuitemradio"]')];
  /** H-1422 EDIT-C5: the deck dialog drops the reason ("Read as Section list."); Collection keeps the parser's line. */
  const expected = (kind: 'collection' | 'deck', full: string) => (kind === 'deck' ? `${full.split(':')[0]}.` : full);
  const missingNumber = (kind: 'collection' | 'deck') => (kind === 'deck' ? 'needs a number.' : 'Start the line with a number');

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));

  for (const kind of ['collection', 'deck'] as const) {
    it(`AC 22 (${kind}): no line with an empty box; the AC 16 code reads "Read as Deck code: the input is a deck code (version 2)." with Change; the menu lists Plain text, Section list, Deck code (Deck code marked); Plain text re-reads at once (MISSING_QUANTITY) and focus returns to Change`, async () => {
      const f = setup(kind);
      expect(el(f).querySelector('.format-line')).toBeNull();
      type(f, README, 'insertFromPaste', true);
      expect(line(f)).toBe(expected(kind, 'Read as Deck code: the input is a deck code (version 2).'));
      const btn = change(f)!;
      expect(btn.textContent!.trim()).toBe('Change');
      expect(btn.getAttribute('aria-label')).toBe('Change format');
      expect(btn.getAttribute('aria-haspopup')).toBe('menu');
      // IMP-012: not an alert, announced politely.
      expect(el(f).querySelector('.format-text')!.getAttribute('aria-live')).toBe('polite');
      expect(el(f).querySelector('.format-line [role="alert"]')).toBeNull();

      btn.focus();
      btn.click();
      f.detectChanges();
      await settle(f);
      expect(items().map((i) => i.textContent!.trim())).toEqual(['Plain text', 'Section list', 'Deck code']);
      expect(items().map((i) => i.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true']);

      items()[0].click();
      f.detectChanges();
      await settle(f);
      expect(line(f)).toBe(expected(kind, 'Read as Plain text: you chose Plain text.'));
      expect(el(f).querySelector('.summary .issues')?.textContent).toContain(missingNumber(kind));
      expect(document.activeElement).toBe(change(f));
    });

    it(`AC 22 (${kind}): "3 Gust / Main Deck:" reads "Read as Section list: found section label Main Deck on line 2."; "3 Gust" reads "Read as Plain text: no section labels found."; OGN-265-1 is plain text`, () => {
      const f = setup(kind);
      type(f, '3 Gust\nMain Deck:');
      expect(line(f)).toBe(expected(kind, 'Read as Section list: found section label Main Deck on line 2.'));
      type(f, '3 Gust', 'insertFromPaste', true);
      // COLL-C2 (v0.32): the collection dialog hides the line for plain text; the deck dialog keeps it, without the
      // reason (H-1422 EDIT-C5).
      if (kind === 'collection') expect(el(f).querySelector('.format-line')).toBeNull();
      else expect(line(f)).toBe(expected(kind, 'Read as Plain text: no section labels found.'));
      type(f, 'OGN-265-1', 'insertFromPaste', true);
      if (kind === 'collection') expect(el(f).querySelector('.format-line')).toBeNull();
      else expect(line(f)).toBe(expected(kind, 'Read as Plain text: no section labels found.'));
      expect(el(f).querySelector('.summary .issues')?.textContent).toContain(missingNumber(kind));
    });
  }

  it('IMP-013: the choice stays while the text is edited and goes when the box is cleared', async () => {
    const f = setup('deck');
    type(f, '3 Gust');
    change(f)!.click();
    f.detectChanges();
    await settle(f);
    items()[1].click(); // Section list
    f.detectChanges();
    await settle(f);
    expect(line(f)).toBe('Read as Section list.'); // H-1422 EDIT-C5
    type(f, '3 Gust\n2 Hextech Ray');
    expect(line(f)).toBe('Read as Section list.');
    expect(el(f).querySelector<HTMLElement>('.format-menu-trigger, .format-change')).not.toBeNull();
    type(f, '', 'deleteContentBackward', true);
    expect(el(f).querySelector('.format-line')).toBeNull();
    type(f, '3 Gust');
    expect(line(f)).toBe('Read as Plain text.');
  });

  it('IMP-012: an uploaded CSV reads "Read as CSV or Excel rows: uploaded file <name>."; a new file clears a chosen format', async () => {
    const f = setup('deck');
    type(f, '3 Gust');
    change(f)!.click();
    f.detectChanges();
    await settle(f);
    items()[2].click(); // Deck code
    f.detectChanges();
    await settle(f);
    expect(line(f)).toBe('Read as Deck code.');
    await pick(f, new File(['Qty,Name\n2,Gust\n'], 'deck.csv'));
    expect(line(f)).toBe('Read as CSV or Excel rows.');
  });
});

describe('SPEC-003 0.27 ACs 66 and 72 in both dialogs (IMP-012, IMP-046 (f), IMP-062; H-1163, H-1164)', () => {
  const formatText = (f: Fixture) => el(f).querySelector('.format-text')?.textContent?.replace(/\s+/g, ' ').trim();
  /** C23 (v0.32): the Add to your collection dialog's hint. */
  const COLLECTION_HINT = 'e.g. 3x Lightning Rush';
  /** Invented shape-A rows (AC 66 form), not a real export. */
  const SHAPE_A = 'Variant Number,Card Name,Foil,Quantity\nOGN-169,Gust,false,3\n';

  it('AC 72 (collection): the hint under the text box reads "e.g. 3x Lightning Rush" (H-1421 COLL-C2); the deck dialog has none (H-1422 EDIT-C3)', () => {
    const f = setup('collection');
    const hintEl = el(f).querySelector('#import-format-hint')!;
    expect(hintEl.textContent!.replace(/\s+/g, ' ').trim()).toBe(COLLECTION_HINT);
    expect(textarea(f).getAttribute('aria-describedby')!.split(' ')).toContain('import-format-hint');
  });

  it('H-1166 / AC 72 (collection): the text box\'s aria-describedby lists each id once: exactly "import-format-hint"', () => {
    const f = setup('collection');
    const ids = textarea(f).getAttribute('aria-describedby')!.trim().split(/\s+/);
    expect(ids).toEqual(['import-format-hint']);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('H-1422 EDIT-C3 / I6 / EDIT-C4 (deck): no format hint under the list and no description on it; the short lede and upload hint', () => {
    const f = setup('deck');
    expect(el(f).querySelector('#import-format-hint')).toBeNull();
    expect(el(f).textContent).not.toContain('One card per line with its number');
    expect(textarea(f).getAttribute('aria-describedby') ?? '').not.toContain('import-format-hint');
    expect(el(f).querySelector('.lede')!.textContent!.trim()).toBe('Paste a deck list or upload a file.');
    expect(el(f).textContent).toContain('CSV, .xlsx or text.');
  });

  it('AC 66 (collection, Add menu Import): a shape-A file fills the text box and the format line reads "…uploaded file <name>, read by its column names."', async () => {
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', file: new File([SHAPE_A], 'exportA.csv') } },
        { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY, updateSize: vi.fn() } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    await settle(f);
    expect(textarea(f).value).toBe('3 Gust OGN-169');
    expect(formatText(f)).toBe('Read as CSV or Excel rows: uploaded file exportA.csv, read by its column names.');
  });

  it('AC 66 (deck, Upload file): the same shape-A file reads by its column names; a positional file does not', async () => {
    const f = setup('deck');
    await pick(f, new File([SHAPE_A], 'exportA.csv'));
    expect(textarea(f).value).toBe('3 Gust OGN-169');
    // H-1422 EDIT-C5: the deck dialog says only how it read the file.
    expect(formatText(f)).toBe('Read as CSV or Excel rows.');
    await pick(f, new File(['Qty,Name\n2,Gust\n'], 'deck.csv'));
    expect(formatText(f)).toBe('Read as CSV or Excel rows.');
  });
});

describe('ImportDialog scan review (SPEC-003 IMP-084, H-1229)', () => {
  const catalog = makeCatalog(['Lightning Rush', 'Gust']);
  const rush = Object.values(catalog.printings).find((p) => p.cardKey === 'lightning rush')!;
  const gust = Object.values(catalog.printings).find((p) => p.cardKey === 'gust')!;
  const list = [
    { printingId: rush.printingId, cardKey: rush.cardKey, count: 2 },
    { printingId: gust.printingId, cardKey: gust.cardKey, count: 1 },
  ];
  const rows = [
    { printingId: rush.printingId, name: 'Lightning Rush', label: 'TST-001', count: 2 },
    { printingId: gust.printingId, name: 'Gust', label: 'TST-002', count: 1 },
  ];
  function open(commit: ImportCommitter['commit']) {
    const close = vi.fn();
    const committer: ImportCommitter = { prepare: vi.fn(), commit };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer, scan: { prepared: preparedFromList(list, catalog), rows } } },
        { provide: MatDialogRef, useValue: { close, addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return { f, close, committer };
  }
  const button = (f: Fixture, label: string) =>
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === label);

  it('IMP-084 (b) to (e) / SPEC-003 AC 78: opens on the review: "Check the cards", "Ready: 3 copies of 2 cards.", a "Scanned cards" list (name, code, ×n; named "<name>, <code>, <n> copies"), no text box, no radios, no Replace, one Add cards', async () => {
    const { f, committer } = open(vi.fn());
    await settle(f);
    expect(el(f).querySelector('.review-heading')!.textContent!.trim()).toBe('Check the cards');
    expect(el(f).querySelector('.totals')!.textContent!.trim()).toBe('3 cards ready.');
    expect(el(f).querySelector('.scanned-heading')!.textContent!.trim()).toBe('Scanned cards');
    const items = Array.from(el(f).querySelectorAll('.scanned-row'));
    expect(items.map((r) => r.getAttribute('aria-label'))).toEqual(['Lightning Rush, TST-001, 2 copies', 'Gust, TST-002, 1 copy']);
    expect(items.map((r) => r.querySelector('.scanned-count')!.textContent!.trim())).toEqual(['×2', '×1']);
    expect(el(f).querySelector('textarea')).toBeNull();
    expect(el(f).querySelectorAll('input[type="radio"]')).toHaveLength(0);
    expect(el(f).textContent).not.toContain('Replace');
    expect(el(f).textContent).not.toContain('Not matched');
    expect(button(f, 'Add cards')).toBeTruthy();
    expect(committer.prepare).not.toHaveBeenCalled();
  });

  it('IMP-084 (f): Back writes nothing and closes with "back" (to the scan screen with its list)', async () => {
    const commit = vi.fn();
    const { f, close } = open(commit);
    await settle(f);
    button(f, 'Back')!.click();
    expect(close).toHaveBeenCalledWith('back');
    expect(commit).not.toHaveBeenCalled();
  });

  it('IMP-084 (g): Add cards commits an Add of the resolved list (per printing); a failed write stays on the review with the message; a written one closes "committed"', async () => {
    const commit = vi
      .fn<ImportCommitter['commit']>()
      .mockResolvedValueOnce({ status: 'error', message: 'Disk full.' })
      .mockResolvedValueOnce({ status: 'written' });
    const { f, close } = open(commit);
    await settle(f);
    button(f, 'Add cards')!.click();
    await settle(f);
    expect(el(f).querySelector('.commit-error')!.textContent).toContain('Disk full.');
    expect(el(f).querySelector('.scanned-row')).not.toBeNull();
    expect(close).not.toHaveBeenCalled();
    button(f, 'Add cards')!.click();
    await settle(f);
    expect(close).toHaveBeenCalledWith('committed');
    const [prepared, mode] = commit.mock.calls[1];
    expect(mode).toBe('add');
    expect(prepared.status === 'ok' && prepared.resolved.cards['lightning rush']).toEqual({ quantity: 2, byPrinting: { [rush.printingId]: 2 } });
  });
});

describe('UI sweep 2026-12-13 Paste dialog (H-1421 findings 14 and 15)', () => {
  const catalog = makeCatalog(['Lightning Rush', 'Gust']);
  function open(answer: boolean | undefined = undefined) {
    const close = vi.fn();
    const keys = new Subject<KeyboardEvent>();
    const backdrop = new Subject<MouseEvent>();
    const ref = { close, addPanelClass: vi.fn(), keydownEvents: () => keys, backdropClick: () => backdrop, disableClose: false };
    const confirm = { open: vi.fn(() => ({ afterClosed: () => of(answer) })) };
    const committer: ImportCommitter = {
      prepare: async (r) => ({ status: 'ok', resolved: resolveCollectionImport(r, catalog), catalog }),
      commit: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer } },
        { provide: MatDialogRef, useValue: ref },
        { provide: MatDialog, useValue: confirm },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return { f, close, keys, backdrop, ref, confirm };
  }
  const button = (f: Fixture, label: string) =>
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === label)!;
  const asked = (confirm: { open: ReturnType<typeof vi.fn> }) =>
    (confirm.open.mock.calls as unknown as [unknown, { data: { title: string; cancel: string; confirm: string } }][]).map(([, c]) => [
      c.data.title,
      c.data.cancel,
      c.data.confirm,
    ]);

  it('finding 14: Cancel with an empty box closes at once, nothing asked', async () => {
    const { f, close, confirm } = open();
    button(f, 'Cancel').click();
    await settle(f);
    expect(confirm.open).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('finding 14: Cancel with a typed list asks "Discard your list?" (Keep editing / Discard); Keep editing keeps the dialog and the text', async () => {
    const { f, close, confirm, ref } = open(false);
    expect(ref.disableClose).toBe(true); // Escape and the backdrop come through the same question
    type(f, '3 Lightning Rush');
    button(f, 'Cancel').click();
    await settle(f);
    expect(asked(confirm)).toEqual([['Discard your list?', IMPORT_DISCARD_KEEP, 'Discard']]);
    expect(IMPORT_DISCARD_KEEP).toBe('Keep editing');
    expect(close).not.toHaveBeenCalled();
    expect(textarea(f).value).toBe('3 Lightning Rush');
  });

  it('finding 14: Discard closes with nothing; Escape and the backdrop ask the same question', async () => {
    const { f, close, confirm, keys, backdrop } = open(true);
    type(f, '3 Lightning Rush');
    keys.next(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    await settle(f);
    expect(confirm.open).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledWith();
    backdrop.next(new MouseEvent('click'));
    await settle(f);
    expect(confirm.open).toHaveBeenCalledTimes(2);
  });

  it('finding 14: Cancel on the review step asks too (the typed list is still there)', async () => {
    const { f, close, confirm } = open(false);
    type(f, '3 Lightning Rush');
    button(f, 'Continue').click();
    await settle(f);
    button(f, 'Cancel').click();
    await settle(f);
    expect(confirm.open).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });

  it('finding 15 / C24: the review lists every left-out line under "Left out:", unreadable lines ("foo bar baz") and unmatched names, in line order', async () => {
    const { f } = open();
    type(f, '3 Lightning Rush\nfoo bar baz\n1 Nothing Like It');
    button(f, 'Continue').click();
    await settle(f);
    expect(REVIEW_TEXT.leftOut).toBe('Left out:');
    expect(el(f).textContent).toContain('Left out:');
    const items = Array.from(el(f).querySelectorAll('.left-out li')).map((li) => li.textContent!.replace(/\s+/g, ' ').trim());
    expect(items).toHaveLength(2);
    expect(items[0]).toMatch(/^Line 2: .*foo bar baz$/);
    expect(items[1]).toBe('Line 3: No card named "Nothing Like It" in the card data.');
  });
});

describe('ImportDialog scan review with foil rows (SPEC-003 0.39 IMP-084 (c), (d), AC 81; H-1641)', () => {
  const catalog = makeCatalog(['Wielder of Water']);
  const w = Object.values(catalog.printings)[0];
  const list = [
    { printingId: w.printingId, cardKey: w.cardKey, count: 1 },
    { printingId: w.printingId, cardKey: w.cardKey, count: 1, foil: true as const },
  ];
  const rows = [
    { printingId: w.printingId, name: 'Wielder of Water', label: 'OGN-055/298', count: 1 },
    { printingId: w.printingId, name: 'Wielder of Water', label: 'OGN-055/298', count: 1, foil: true as const },
  ];
  function open(commit: ImportCommitter['commit']) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer: { prepare: vi.fn(), commit }, scan: { prepared: preparedFromList(list, catalog), rows } } },
        { provide: MatDialogRef, useValue: { close, addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return { f, close };
  }

  it('IMP-084 (d) / AC 81: two rows, the foil one with the FOIL chip after the code and named "…, 1 copy, foil"; the heading and the summary are unchanged ("2 cards ready.")', async () => {
    const { f } = open(vi.fn());
    await settle(f);
    const items = Array.from(el(f).querySelectorAll('.scanned-row'));
    expect(items.map((r) => r.getAttribute('aria-label'))).toEqual(['Wielder of Water, OGN-055/298, 1 copy', 'Wielder of Water, OGN-055/298, 1 copy, foil']);
    expect(items[0].querySelector('.foil-chip')).toBeNull();
    const chip = items[1].querySelector('.scanned-code .foil-chip')!;
    expect(chip.textContent!.trim()).toBe('FOIL');
    expect(el(f).querySelector('.review-heading')!.textContent!.trim()).toBe('Check the cards');
    expect(el(f).querySelector('.totals')!.textContent!.trim()).toBe('2 cards ready.');
  });

  it('IMP-084 (c) / AC 81: Add cards writes byPrinting x2 and marks f 1 (promo never set)', async () => {
    const commit = vi.fn<ImportCommitter['commit']>().mockResolvedValue({ status: 'written' });
    const { f, close } = open(commit);
    await settle(f);
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Add cards')!.click();
    await settle(f);
    expect(close).toHaveBeenCalledWith('committed');
    const [prepared, mode] = commit.mock.calls[0];
    expect(mode).toBe('add');
    expect(prepared.status === 'ok' && prepared.resolved.cards[w.cardKey]).toEqual({ quantity: 2, byPrinting: { [w.printingId]: 2 }, marks: { [w.printingId]: { f: 1 } } });
  });
});

describe('ImportDialog scan review with four kinds of rows (SPEC-003 IMP-084 (c), (d), SPEC-020 AC 209, SCAN-175 (c), SCAN-176 (b); H-1765)', () => {
  const catalog = makeCatalog(['Wielder of Water']);
  const w = Object.values(catalog.printings)[0];
  const kinds = [{}, { foil: true as const }, { promo: true as const }, { foil: true as const, promo: true as const }];
  const list = kinds.map((k) => ({ printingId: w.printingId, cardKey: w.cardKey, count: 1, ...k }));
  const base = { printingId: w.printingId, name: 'Wielder of Water', label: 'OGN-055/298', count: 1 };
  function open(rows: object[], commit: ImportCommitter['commit'] = vi.fn(), lines = list) {
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer: { prepare: vi.fn(), commit }, scan: { prepared: preparedFromList(lines, catalog), rows } } },
        { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const f = TestBed.createComponent(ImportDialog);
    f.detectChanges();
    return f;
  }
  const items = (f: Fixture) => Array.from(el(f).querySelectorAll('.scanned-row'));
  const words = (r: Element) => r.querySelector('.scanned-code')!.textContent!.replace(/\s+/g, ' ').trim();

  it('AC 209 / IMP-084 (d): four rows named ending nothing, ", foil", ", promo" and ", promo foil", with the chip and the word as in the scan list', async () => {
    const f = open([base, { ...base, foil: true }, { ...base, promo: true }, { ...base, foil: true, promo: true, word: 'Foil' }]);
    await settle(f);
    expect(items(f).map((r) => r.getAttribute('aria-label'))).toEqual(['', ', foil', ', promo', ', promo foil'].map((end) => `Wielder of Water, OGN-055/298, 1 copy${end}`));
    expect(items(f).map((r) => r.querySelector('.foil-chip')?.textContent?.trim() ?? null)).toEqual([null, 'FOIL', 'PROMO', 'PROMO']);
    expect(words(items(f)[3])).toMatch(/^OGN-055\/298 Foil ?PROMO$/);
  });

  it('SCAN-175 (c) / IMP-084 (d): under a chip of the printing\'s own (AA) the word says every mark and no mark chip shows', async () => {
    const aa = { ...base, label: 'OGN-030a/298 Alt Art' };
    const f = open([{ ...aa, foil: true, word: 'Foil' }, { ...aa, promo: true, word: 'Promo' }, { ...aa, foil: true, promo: true, word: 'Promo foil' }]);
    await settle(f);
    expect(items(f).map(words)).toEqual(['Foil', 'Promo', 'Promo foil'].map((x) => `OGN-030a/298 Alt Art ${x}`));
    expect(el(f).querySelector('.scanned-row .foil-chip')).toBeNull();
  });

  it('SPEC-003 AC 82 / IMP-084 (c), (d): a scan of 3 copies, 1 unmarked, 1 promo and 1 promo foil, reviews as three rows, the last two with the PROMO chip; Add cards hands over their marks', async () => {
    const three = list.filter((l) => !('foil' in l) || 'promo' in l);
    const commit = vi.fn<ImportCommitter['commit']>().mockResolvedValue({ status: 'written' });
    const f = open([base, { ...base, promo: true }, { ...base, foil: true, promo: true, word: 'Foil' }], commit, three);
    await settle(f);
    expect(el(f).querySelector('.cards-review-content .totals')!.textContent!.trim()).toBe('3 cards ready.');
    expect(items(f).map((r) => r.getAttribute('aria-label'))).toEqual(['', ', promo', ', promo foil'].map((end) => `Wielder of Water, OGN-055/298, 1 copy${end}`));
    expect(items(f).map((r) => r.querySelector('.foil-chip')?.textContent?.trim() ?? null)).toEqual([null, 'PROMO', 'PROMO']);
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Add cards')!.click();
    await settle(f);
    expect(commit).toHaveBeenCalledTimes(1);
    const [prepared, mode] = commit.mock.calls[0];
    expect(mode).toBe('add');
    expect(prepared.status === 'ok' && prepared.resolved.cards).toEqual({ [w.cardKey]: { quantity: 3, byPrinting: { [w.printingId]: 3 }, marks: { [w.printingId]: { p: 1, fp: 1 } } } });
  });

  it('AC 209 / IMP-084 (c): Add cards writes byPrinting x4 and marks f 1, p 1, fp 1', async () => {
    const commit = vi.fn<ImportCommitter['commit']>().mockResolvedValue({ status: 'written' });
    const f = open([base], commit);
    await settle(f);
    Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Add cards')!.click();
    await settle(f);
    const [prepared] = commit.mock.calls[0];
    expect(prepared.status === 'ok' && prepared.resolved.cards[w.cardKey]).toEqual({ quantity: 4, byPrinting: { [w.printingId]: 4 }, marks: { [w.printingId]: { f: 1, p: 1, fp: 1 } } });
  });
});

describe('SPEC-003 0.39 IMP-083 (m8): the review step for a scan shows the foil word; a text import\'s review still does not ((j); H-1652)', () => {
  const button = (f: Fixture, label: string) => Array.from(el(f).querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === label)!;

  it('IMP-083 (m8): the scan list\'s foil line shows the FOIL chip and ", foil" in its name; the same copy typed as "-Foil" reviews with no foil word anywhere in the step', async () => {
    const catalog = fixtureF1();
    const fury = catalog.printings['OGN-007a/298'];
    // A scan list line with a foil count: the review names the foil (IMP-084 (d)).
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            kind: 'collection',
            committer: { prepare: vi.fn(), commit: vi.fn() },
            scan: {
              prepared: preparedFromList([{ printingId: fury.printingId, cardKey: fury.cardKey, count: 1, foil: true }], catalog),
              rows: [{ printingId: fury.printingId, name: 'Fury Rune', label: 'OGN-007a/298', count: 1, foil: true }],
            },
          },
        },
        { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const scan = TestBed.createComponent(ImportDialog);
    scan.detectChanges();
    await settle(scan);
    const row = el(scan).querySelector('.scanned-row')!;
    expect(row.getAttribute('aria-label')).toBe('Fury Rune, OGN-007a/298, 1 copy, foil');
    expect(row.querySelector('.foil-chip')!.textContent!.trim()).toBe('FOIL');
    TestBed.resetTestingModule();

    // The same foil copy from typed text (IMP-083 (f)): its review step shows no mark, as (j) says outside Collection.
    TestBed.configureTestingModule({
      imports: [ImportDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { kind: 'collection', committer: { prepare: async (r: Parameters<ImportCommitter['prepare']>[0]) => ({ status: 'ok', resolved: resolveCollectionImport(r, catalog), catalog }), commit: vi.fn() } } },
        { provide: MatDialogRef, useValue: { close: vi.fn(), addPanelClass: vi.fn(), keydownEvents: () => EMPTY, backdropClick: () => EMPTY } },
      ],
    });
    const text = TestBed.createComponent(ImportDialog);
    text.detectChanges();
    type(text, '1 Fury Rune OGN-007a-Foil');
    button(text, 'Continue').click();
    await settle(text);
    const review = el(text).querySelector('.cards-review-content')!;
    expect(review.querySelector('.review-heading')!.textContent!.trim()).toBe('Check the cards');
    expect(review.querySelector('.totals')!.textContent!.trim()).toBe('1 card ready.');
    expect(review.querySelector('.foil-chip')).toBeNull();
    expect(review.textContent).not.toMatch(/foil/i);
    expect(Array.from(review.querySelectorAll('[aria-label]')).map((x) => x.getAttribute('aria-label')).join(' ')).not.toMatch(/foil/i);
  });
});

describe('SPEC-006 AC 70 short strings of the Import deck dialog (DECK-001; H-1453)', () => {
  const README =
    'CIAAAAAAAAAQCAAAA4AACAIAABMQAAILAAAAICIMDMOVOX3AM5UHIAIDAAACO6XYAEAQKAAABX3QDGACUABKIAQAAEBQAAAWDBOQCAQAABMHE';
  const line = (f: Fixture) => el(f).querySelector('.format-text')?.textContent?.replace(/\s+/g, ' ').trim();
  const issues = (f: Fixture) => [...el(f).querySelectorAll('.summary .issues li')].map((li) => li.textContent!.replace(/\s+/g, ' ').trim());
  const clickContinue = (f: Fixture) => {
    [...el(f).querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Continue')!.click();
    f.detectChanges();
  };

  it('AC 70 (1): "Main Deck:" / "3 Ion Arc" reads "Read as Section list." (no reason) with Change', () => {
    const f = setup('deck');
    type(f, 'Main Deck:\n3 Ion Arc');
    expect(line(f)).toBe('Read as Section list.');
    expect(el(f).querySelector('.format-change')!.textContent!.trim()).toBe('Change');
  });

  it('AC 70 (2): an empty box and Continue reads "Add a card line first."', () => {
    const f = setup('deck');
    clickContinue(f);
    expect(alert(f)).toBe('Add a card line first.');
  });

  it('AC 70 (3): "Ashen Hauler 21" on line 4 reads "Line 4: needs a number. Ashen Hauler 21"', () => {
    const f = setup('deck');
    type(f, '1 Gust\n1 Gust\n1 Gust\nAshen Hauler 21');
    expect(issues(f)).toEqual(['Line 4: needs a number. Ashen Hauler 21']);
  });

  it('AC 70 (4): a deck code whose group 2 names an unknown set reads "Group 2 skipped: unknown set."', () => {
    const f = setup('deck');
    const code = encodeTestDeckCode({ version: 2, main: [{ set: 0, number: '169', count: 2 }, { set: 9, number: '1', count: 1 }] });
    type(f, code, 'insertFromPaste', true);
    expect(el(f).querySelector('.summary .issues')!.textContent).toContain('Group 2 skipped: unknown set.');
  });

  it('AC 70 (5): a one-word input that looks like a deck code but does not decode reads "Read as plain text."', () => {
    const f = setup('deck');
    type(f, README.slice(0, 20), 'insertFromPaste', true);
    expect(el(f).querySelector('.summary .issues')!.textContent).toContain('Read as plain text.');
  });

  it('AC 70 (6): uploading deck.xls reads "Use .xlsx or .csv." and the upload hint reads "CSV, .xlsx or text."', async () => {
    const f = setup('deck');
    expect(hint(f)).toBe('CSV, .xlsx or text.');
    await pick(f, new File(['x'], 'deck.xls'));
    expect(alert(f)).toBe('Use .xlsx or .csv.');
  });

  it('AC 70 (7): the same texts in Add to your collection show the long forms of IMP-012 and IMP-021', () => {
    const f = setup('collection');
    type(f, 'Main Deck:\n3 Ion Arc\nAshen Hauler 21');
    expect(line(f)).toMatch(/^Read as Section list: .+\.$/);
    expect(el(f).querySelector('.summary .issues')!.textContent).toContain('Start the line with a number, like "1 Card name" or "1x Card name".');
  });

  it('AC 70 (7): in Add to your collection an empty box and Continue keeps the long form', () => {
    const g = setup('collection');
    clickContinue(g);
    expect(alert(g)).toBe('Add at least one line with a number and a card name first.');
  });
});
