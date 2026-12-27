/** SPEC-020 SCAN-004, SCAN-062 (H-1782): "Discard your list?" goes with the scanner when that closes from outside. */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog, MatDialogState, type MatDialogRef } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { AppDialog } from '../app-dialog';
import { ConfirmDialog } from '../dialog/confirm-dialog';
import { resetDialogHistory } from '../dialog-history';
import { ScanScreen } from './scan-screen';

@Component({ template: '<button type="button">x</button>' })
class Scanner {}

describe('SPEC-020 SCAN-004, SCAN-062 "Discard your list?" (H-1782)', () => {
  let dialog: MatDialog;
  let scanner: MatDialogRef<Scanner>;
  let clear: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    resetDialogHistory();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }]), { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, { provide: MatDialog, useClass: AppDialog }],
    });
    dialog = TestBed.inject(MatDialog);
    scanner = dialog.open(Scanner);
    clear = vi.fn();
  });
  afterEach(() => {
    dialog.closeAll();
    TestBed.tick();
    resetDialogHistory();
  });

  /** Close on a list of 2 copies: the question, and what the screen makes of it. */
  const ask = () => {
    const screen = Object.assign(Object.create(ScanScreen.prototype) as object, {
      dialog,
      ref: scanner,
      destroyed: false,
      covered: 0,
      totals: signal({ copies: 2, cards: 1 }),
      store: { clear },
      coverExtra: () => undefined,
    }) as unknown as { canClose(): Promise<boolean> };
    const closes = screen.canClose();
    TestBed.tick();
    const question = dialog.openDialogs.find((d) => d.componentInstance instanceof ConfirmDialog) as MatDialogRef<ConfirmDialog, boolean>;
    return { closes, question };
  };

  it('SCAN-004 (H-1782): the scanner closes from outside (signed out, the page left): the question closes too, and nothing is discarded by it', async () => {
    const { closes, question } = ask();
    expect(question.getState()).toBe(MatDialogState.OPEN);
    scanner.close();
    expect(question.getState()).not.toBe(MatDialogState.OPEN);
    expect(await closes).toBe(true); // the scanner's closing goes on: no "keep open", which would add a history entry
    expect(clear).not.toHaveBeenCalled();
  });

  it('SCAN-062: Keep adding keeps the scanner and the list; Discard clears the kept list', async () => {
    const keep = ask();
    keep.question.close(false);
    expect(await keep.closes).toBe(false);
    expect(clear).not.toHaveBeenCalled();
    expect(scanner.getState()).toBe(MatDialogState.OPEN);
    const discard = ask();
    discard.question.close(true);
    expect(await discard.closes).toBe(true);
    expect(clear).toHaveBeenCalledOnce();
  });
});
