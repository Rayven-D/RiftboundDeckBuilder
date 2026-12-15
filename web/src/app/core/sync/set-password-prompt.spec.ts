import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTH_PROVIDERS } from './auth-providers';
import { SYNC_ADAPTERS, SyncService } from './sync.service';
import { FakeAuth, FakeFirestore, FakeRemote } from '../../shared/sync/testing/fakes';
import type { SyncEngine } from '../../shared/sync/sync-engine';
import type { GateState } from '../../shared/sync/gate';
import { SignInGate } from './sign-in-gate';
import { trackRouteTransition } from '../../shared/route-transition';

/** Holds the gate at 'signed-out' until released, as a slow first render does: the race of H-1311 retry 3. */
@Injectable()
class HeldGate extends SignInGate {
  hold = false;
  private latest: GateState | null = null;
  override set(state: GateState): void {
    if (this.hold) {
      this.latest = state;
      return;
    }
    super.set(state);
  }
  release(): void {
    this.hold = false;
    if (this.latest) super.set(this.latest);
  }
}

/**
 * SPEC-010 v0.38 SYNC-184 / SYNC-185 (H-1311 retry 3): the required Set a password dialog opens after an email-link
 * sign-in even when the password check answers before the gate has left 'signed-out' (the race the e2e found), and
 * opens once only.
 */
const heading = () =>
  Array.from(document.querySelectorAll('.cdk-overlay-container mat-dialog-container h2')).map((h) => h.textContent?.trim());

async function start(auth: FakeAuth, existing = true) {
  localStorage.clear();
  const db = new FakeFirestore();
  if (existing) db.docs.set('users/uA', { schemaVersion: 1, createdAt: 1, updatedAt: 1, syncedAt: 1, lastClientVersion: 'x', username: 'RJ' });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AUTH_PROVIDERS, useValue: ['password', 'email-link'] },
      { provide: SignInGate, useClass: HeldGate },
      { provide: SYNC_ADAPTERS, useValue: async () => ({ auth, remote: new FakeRemote(db) }) },
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      {
        provide: MatSnackBar,
        useValue: { open: () => ({ onAction: () => ({ subscribe: () => undefined }) }), dismiss: () => undefined },
      },
    ],
  });
  const sync = TestBed.inject(SyncService);
  sync.start();
  await vi.waitFor(() => expect(sync.status().kind).toBe('signed-out'));
  const engine = (sync as unknown as { engine: SyncEngine }).engine;
  return { sync, engine, gate: TestBed.inject(SignInGate) as HeldGate };
}

describe('Set a password after sign-in (SPEC-010 v0.38 SYNC-184, SYNC-185)', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    localStorage.clear();
  });

  it('SYNC-185 (d) (H-1311 retry 3) an email-link sign-in whose password check answers at once still opens Set a password, once', async () => {
    const auth = new FakeAuth();
    auth.email = 'rj@example.com';
    auth.passwordSet = false;
    const asked = vi.spyOn(auth, 'hasPassword');
    const { sync, engine, gate } = await start(auth);
    gate.hold = true; // the check answers while the gate still reads signed-out
    const signedIn = engine.signIn('email-link', 'rj@example.com');
    await vi.waitFor(() => expect(asked).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(gate.state()).toBe('signed-out');
    gate.release();
    await signedIn;
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    await vi.waitFor(() => expect(heading()).toContain('Set a password'));
    expect(heading().filter((h) => h === 'Set a password')).toHaveLength(1);
  });

  it('H-1322 Set a password waits for a running route view transition (the email link clean-up), then opens', async () => {
    const auth = new FakeAuth();
    auth.email = 'rj@example.com';
    auth.passwordSet = false;
    const { sync, engine } = await start(auth);
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r)));
    await engine.signIn('email-link', 'rj@example.com');
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    await new Promise((r) => setTimeout(r, 50));
    expect(heading()).not.toContain('Set a password'); // not while the transition runs
    finish();
    await vi.waitFor(() => expect(heading()).toContain('Set a password'));
    expect(heading().filter((h) => h === 'Set a password')).toHaveLength(1);
  });

  it('H-1322 Choose a username waits for a running route view transition, then opens', async () => {
    const { sync } = await start(new FakeAuth());
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r)));
    void sync.promptUsername();
    await new Promise((r) => setTimeout(r, 50));
    expect(heading()).not.toContain('Choose a username');
    finish();
    await vi.waitFor(() => expect(heading()).toContain('Choose a username'));
  });

  it('SYNC-184 (b) a password sign-in is not asked', async () => {
    const auth = new FakeAuth();
    auth.email = 'rj@example.com';
    auth.passwordSet = false;
    const { sync, engine } = await start(auth);
    const uid = await engine.passwordAuth('rj@example.com', ['secret', 'pw'].join('-'), false);
    await engine.finishSignIn(uid, 'password');
    await vi.waitFor(() => expect(sync.status().kind).toBe('synced'));
    await new Promise((r) => setTimeout(r, 50));
    expect(heading()).not.toContain('Set a password');
  });

  it('H-1328 a new account that signs out from Set a password gets no Choose a username', async () => {
    const auth = new FakeAuth();
    auth.email = 'new@example.com';
    auth.passwordSet = false;
    const { sync, engine } = await start(auth, false);
    await engine.signIn('email-link', 'new@example.com');
    await vi.waitFor(() => expect(heading()).toContain('Set a password'));
    const signOut = Array.from(document.querySelectorAll<HTMLButtonElement>('.cdk-overlay-container button')).find(
      (b) => b.textContent?.trim() === 'Sign out',
    )!;
    signOut.click();
    await vi.waitFor(() => expect(sync.status().kind).toBe('signed-out'));
    await new Promise((r) => setTimeout(r, 100));
    expect(heading()).not.toContain('Set a password');
    expect(heading().some((h) => /username/i.test(h ?? ''))).toBe(false);
  });
});
