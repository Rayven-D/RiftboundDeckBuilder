import { Component, DestroyRef, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { ProfileCards } from '../../core/friends/profile-cards.service';
import { SignInGate } from '../../core/sync/sign-in-gate';
import { SignInPanel } from '../../core/sync/sign-in-panel';
import { FriendsPage, type FriendsTab } from './friends-page';

/**
 * SPEC-018 FRND-001 (H-832): `/friends` and `/friends/trades`, gated like Collection (SPEC-010 SYNC-009). Signed in,
 * the page; otherwise the heading and the shared sign-in panel, and `FriendsPage` is not created, so no listener runs.
 * FRND-082 (H-1892): one visit for the user's displayed cards, kept when the tab changes.
 */
@Component({
  selector: 'app-friends-gate',
  imports: [FriendsPage, SignInPanel],
  template: `
    @if (gate.open()) {
      <app-friends-page [tab]="tab()" />
    } @else {
      <header class="page-header">
        <h1>Friends</h1>
      </header>
      <app-sign-in-panel />
    }
  `,
})
export class FriendsGate {
  protected readonly gate = inject(SignInGate);
  private readonly data = toSignal(inject(ActivatedRoute).data.pipe(map((d) => d['friendsTab'] as FriendsTab | undefined)));
  protected readonly tab = computed<FriendsTab>(() => (this.data() === 'trades' ? 'trades' : 'friends'));

  constructor() {
    inject(DestroyRef).onDestroy(inject(ProfileCards).visit());
  }
}
