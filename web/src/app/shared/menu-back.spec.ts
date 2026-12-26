/** H-2155: the system Back closes a menu with `appMenuBack` and stays on the page; a menu closed any other way leaves no history entry. */
import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dialogEntryRemoved, resetDialogHistory } from './dialog-history';
import { MenuBack } from './menu-back';

@Component({
  imports: [MatMenu, MatMenuItem, MatMenuTrigger, MenuBack],
  template: `
    @if (shown()) {
      <button type="button" id="sort" [matMenuTriggerFor]="menu" appMenuBack>Sort</button>
      <mat-menu #menu="matMenu"><button mat-menu-item type="button" (click)="choose()">Name</button></mat-menu>
    }
  `,
})
class Host {
  readonly shown = signal(true);
  /** What the address bar's owner found when the item's change was made. */
  readonly changedOn: unknown[] = [];
  protected choose(): void {
    void dialogEntryRemoved().then(() => this.changedOn.push(history.state));
  }
}

const PAGE = { page: 'h2155' };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('appMenuBack (H-2155)', () => {
  let fixture: ComponentFixture<Host>;
  let home: string;

  beforeEach(async () => {
    await pause(100); // Backs left by earlier files land first
    resetDialogHistory();
    home = location.href;
    history.pushState(PAGE, '', '/h2155-page');
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([]), { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }],
    });
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });
  afterEach(async () => {
    fixture.destroy();
    await pause(100);
    resetDialogHistory();
    history.replaceState(null, '', home);
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  const trigger = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#sort')!;
  const item = () => document.querySelector<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]');
  async function open(): Promise<void> {
    trigger().focus();
    trigger().click();
    await fixture.whenStable();
    expect(item()).not.toBeNull();
    expect(history.state).toMatchObject({ riftDialog: expect.any(String) });
  }
  async function settled(): Promise<void> {
    await pause(100);
    await fixture.whenStable();
  }

  it('H-2155: Back closes the menu, the page and its address stay, and the focus is on the button', async () => {
    await open();
    history.back();
    await settled();
    expect(item()).toBeNull();
    expect(history.state).toEqual(PAGE);
    expect(location.pathname).toBe('/h2155-page');
    expect(document.activeElement).toBe(trigger());
  });

  it('H-2155: an item chosen, Escape, a press beside the menu and the page going away each leave no entry behind', async () => {
    const ways: Record<string, () => void> = {
      item: () => item()!.click(),
      Escape: () => {
        const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
        Object.defineProperty(e, 'keyCode', { value: 27 });
        item()!.dispatchEvent(e);
      },
      beside: () => document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click(),
      'page gone': () => fixture.componentInstance.shown.set(false),
    };
    for (const [name, close] of Object.entries(ways)) {
      await open();
      close();
      await settled();
      expect(item(), name).toBeNull();
      expect(history.state, name).toEqual(PAGE);
    }
  });

  it("H-2155 / H-1822: an item that waits for dialogEntryRemoved makes its change on the page's own entry", async () => {
    await open();
    item()!.click();
    await settled();
    expect(fixture.componentInstance.changedOn).toEqual([PAGE]);
  });
});
