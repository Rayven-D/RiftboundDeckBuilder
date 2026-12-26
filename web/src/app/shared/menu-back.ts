import { DestroyRef, Directive, inject } from '@angular/core';
import { MatMenuTrigger } from '@angular/material/menu';
import { Router } from '@angular/router';
import { NEVER } from 'rxjs';
import { trackDialogBack } from './dialog-history';

/**
 * H-2155: the browser / system Back closes the menu of this trigger and stays on the page, as with dialogs. However the menu
 * closes, its history entry goes in the same task, so an item that writes to the address waits for `dialogEntryRemoved` and
 * finds it on its way. An item that opens a page or changes the address while the menu stays open must not have this.
 */
@Directive({ selector: '[appMenuBack]' })
export class MenuBack {
  constructor() {
    const trigger = inject(MatMenuTrigger, { self: true });
    const router = inject(Router);
    let release = (): void => undefined;
    trigger.menuOpened.subscribe(() => {
      release = trackDialogBack({ afterClosed: () => NEVER }, router, () => trigger.closeMenu()).release;
    });
    trigger.menuClosed.subscribe(() => release());
    inject(DestroyRef).onDestroy(() => release()); // the trigger closes its menu then without saying so
  }
}
