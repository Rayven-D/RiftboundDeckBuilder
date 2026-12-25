/** SPEC-020 SCAN-004 (H-1782): a sheet over the scanner goes with it. */
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog, MatDialogState } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AppDialog } from '../app-dialog';
import { resetDialogHistory } from '../dialog-history';
import { closeWith } from './close-with';

@Component({ template: '<button type="button">x</button>' })
class Sheet {}

describe('closeWith (H-1782)', () => {
  let dialog: MatDialog;
  beforeEach(() => {
    resetDialogHistory();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', children: [] }]), { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, { provide: MatDialog, useClass: AppDialog }],
    });
    dialog = TestBed.inject(MatDialog);
  });
  afterEach(() => {
    dialog.closeAll();
    TestBed.tick();
    resetDialogHistory();
  });

  it('SCAN-004 (H-1782): the dialog under it starts to close: the sheet closes too, with no answer', async () => {
    const scanner = dialog.open(Sheet);
    const ref = closeWith(dialog.open<Sheet, unknown, string>(Sheet), scanner);
    TestBed.tick();
    const answer = firstValueFrom(ref.afterClosed());
    expect(ref.getState()).toBe(MatDialogState.OPEN);
    scanner.close();
    expect(ref.getState()).not.toBe(MatDialogState.OPEN);
    expect(await answer).toBeUndefined();
  });

  it('SCAN-004 (H-1782): closed on its own, the sheet keeps its answer and the dialog under it stays open', async () => {
    const scanner = dialog.open(Sheet);
    const ref = closeWith(dialog.open<Sheet, unknown, string>(Sheet), scanner);
    TestBed.tick();
    const answer = firstValueFrom(ref.afterClosed());
    ref.close('chosen');
    expect(await answer).toBe('chosen');
    expect(scanner.getState()).toBe(MatDialogState.OPEN);
  });
});
