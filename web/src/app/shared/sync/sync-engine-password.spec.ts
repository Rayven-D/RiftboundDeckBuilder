/**
 * SPEC-010 v0.37 (H-1310, build H-1311), engine side of email + password sign-in: `passwordAuth` runs only the
 * Firebase step and shows nothing on failure (the dialog shows SYNC-179); `finishSignIn` then does what every sign-in
 * does (SYNC-005 / SYNC-048): "You're signed in." and the first-sign-in flow. The password is never kept (SYNC-176 (e)).
 */
import { FakeFirestore } from './testing/fakes';
import { Device, T0 } from './testing/device';
import { MESSAGES } from './sync-engine';

describe('Email + password in the engine (SPEC-010 SYNC-176…SYNC-180)', () => {
  let db: FakeFirestore;
  beforeEach(() => {
    db = new FakeFirestore();
    db.serverTime = T0;
    localStorage.clear();
  });

  it('SYNC-178 / AC 120 passwordAuth then finishSignIn: account created, "You\'re signed in." once, gate open', async () => {
    const d = new Device(db);
    d.auth.enabled = ['password', 'email-link'];
    d.auth.nextSignIn = 'uA';
    const uid = await d.engine.passwordAuth('new@example.com', '12345678', true);
    expect(uid).toBe('uA');
    expect(d.auth.passwordCalls).toEqual([['new@example.com', true]]);
    expect(d.notices).toEqual([]); // nothing until the dialog closed and the service finishes
    await d.engine.finishSignIn(uid);
    await d.settle();
    expect(d.notices.filter((n) => n === MESSAGES.signedIn)).toHaveLength(1);
    expect(db.docs.has('users/uA')).toBe(true); // SYNC-048 case (a): the first sign-in created the account
    expect(d.engine.gate()).toBe('open');
  });

  it('SYNC-179 a failed password sign-in rejects with the Firebase error and shows no notice (no SYNC-005 text)', async () => {
    const d = new Device(db);
    d.auth.enabled = ['password'];
    d.auth.passwordError = Object.assign(new Error('x'), { code: 'auth/invalid-credential' });
    await expect(d.engine.passwordAuth('pw@example.com', 'nope', false)).rejects.toMatchObject({ code: 'auth/invalid-credential' });
    await d.settle();
    expect(d.notices).toEqual([]);
    expect(d.engine.gate()).not.toBe('open');
  });

  it('SYNC-180 sendPasswordReset reaches the adapter with the address', async () => {
    const d = new Device(db);
    d.auth.enabled = ['password'];
    await d.engine.sendPasswordReset('pw@example.com');
    expect(d.auth.resetsSent).toEqual(['pw@example.com']);
  });

  it('SYNC-184 (a), (b) onSessionOpened says how: email-link and restored sessions are checked, password ones say password', async () => {
    const d = new Device(db);
    d.auth.enabled = ['password', 'email-link'];
    d.auth.nextSignIn = 'uA';
    await d.engine.signIn('email-link', 'rj@example.com');
    await d.settle();
    await d.engine.finishSignIn(await d.engine.passwordAuth('rj@example.com', 'x', false), 'password');
    await d.settle();
    expect(d.sessionsOpened).toEqual(['email-link', 'password']);
    const reopened = d.reload();
    reopened.auth.uid = 'uA';
    await reopened.engine.start();
    await reopened.settle();
    expect(reopened.sessionsOpened).toEqual(['restored']);
  });

  it('SYNC-184 / SYNC-185 hasPassword and setPassword pass through to Auth', async () => {
    const d = new Device(db);
    d.auth.nextSignIn = 'uA';
    await d.engine.signIn('email-link', 'rj@example.com');
    d.auth.passwordSet = false;
    expect(await d.engine.hasPassword()).toBe(false);
    d.auth.setPasswordResults = ['needs-recent-sign-in', 'ok'];
    expect(await d.engine.setPassword('12345678')).toBe('needs-recent-sign-in');
    expect(await d.engine.setPassword('12345678')).toBe('ok');
    expect(await d.engine.hasPassword()).toBe(true);
  });

  it('SYNC-176 (e) / AC 124 the password is not in localStorage or sessionStorage after a password sign-in', async () => {
    const d = new Device(db);
    d.auth.enabled = ['password'];
    d.auth.nextSignIn = 'uA';
    const secret = ['Sx', Date.now().toString(36), 'z'].join('-');
    await d.engine.finishSignIn(await d.engine.passwordAuth('pw@example.com', secret, false));
    await d.settle();
    const stored = [localStorage, sessionStorage].flatMap((s) => Array.from({ length: s.length }, (_, i) => s.getItem(s.key(i)!) ?? ''));
    expect(stored.some((v) => v.includes(secret))).toBe(false);
  });
});
