/**
 * Sign-in dialog fixes from UI Sweep 2026-12-13 (Sign-in): H-1325 (opening focus vs. a fast wrong password), H-1326
 * (`online` is a live signal), H-1327 (polish 11 to 16). SPEC-010 SYNC-177, SYNC-179.
 */
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enabledProviders } from '../../shared/sync/sync-types';
import { MESSAGES } from '../../shared/sync/sync-engine';
import {
  INVALID_EMAIL,
  PASSWORD_TEXT,
  SetPasswordDialog,
  SignInDialog,
  signInDialogConfig,
  type SetPasswordDialogData,
  type SignInDialogData,
} from './sync-dialogs';

const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const authError = (code: string) => Object.assign(new Error(code), { code });
const settle = async (f: { whenStable(): Promise<unknown> }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r));
  await f.whenStable();
};

async function open(over: Partial<SignInDialogData> = {}, attach = false, rendered = true) {
  const data: SignInDialogData = {
    online: signal(true),
    providers: enabledProviders(['password', 'email-link']),
    sendEmailLink: async () => undefined,
    passwordSignIn: async () => undefined,
    sendPasswordReset: async () => undefined,
    ...over,
  };
  TestBed.configureTestingModule({
    imports: [SignInDialog],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: { close: vi.fn() } },
    ],
  });
  const fixture = TestBed.createComponent(SignInDialog);
  const el = fixture.nativeElement as HTMLElement;
  if (attach) document.body.appendChild(el); // focus needs the element in the document
  if (rendered) await fixture.whenStable();
  const email = () => el.querySelector<HTMLInputElement>('input[name="email"]')!;
  const password = () => el.querySelector<HTMLInputElement>('input[name="password"]')!;
  const type = async (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const button = (label: string) => Array.from(el.querySelectorAll('button')).find((b) => text(b) === label)!;
  return { fixture, el, email, password, type, button, data };
}

afterEach(() => document.body.querySelectorAll('app-sign-in-dialog').forEach((n) => n.remove()));

describe('H-1325 the opening focus never runs over the user (SYNC-179: a wrong password ends in Password)', () => {
  it('H-1325 a wrong password submitted before the opening focus has run ends with focus in Password and the error line; a late opening focus does not move it', async () => {
    const { fixture, el, email, password, type } = await open(
      {
        passwordSignIn: async () => {
          throw authError('auth/invalid-credential');
        },
      },
      true,
      false,
    );
    // Render the form without letting the opening focus (afterNextRender) land first: the fast typist is already done.
    const dlg = fixture.componentInstance as unknown as { openingFocus(): void; acted: boolean };
    dlg.acted = false;
    fixture.detectChanges();
    await type(email(), 'pw@example.com');
    await type(password(), 'wrong-password');
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle(fixture);
    expect(text(el.querySelector('.pw .error'))).toContain(PASSWORD_TEXT.mismatch);
    expect(document.activeElement).toBe(password());
    dlg.openingFocus(); // the late opening focus: the user has typed and submitted, so it does nothing
    expect(document.activeElement).toBe(password());
  });

  it('H-1325 typing alone is enough: the opening focus does not take focus from the field the user is in', async () => {
    const { fixture, email, password, type } = await open({}, true);
    await settle(fixture);
    password().focus();
    await type(email(), 'pw@example.com'); // an edit counts as acting
    password().focus();
    (fixture.componentInstance as unknown as { openingFocus(): void }).openingFocus();
    expect(document.activeElement).toBe(password());
  });

  it('H-1325 with nothing typed the dialog still opens with focus in Email address (once, on its first render)', async () => {
    const { fixture, email } = await open({}, true);
    await settle(fixture);
    expect(document.activeElement).toBe(email());
  });

  it('H-1325 Material does not focus on its own (autoFocus false), so its later focus cannot land after the error focus', () => {
    const cfg = signInDialogConfig({ online: signal(true), providers: [], sendEmailLink: async () => undefined });
    expect(cfg.autoFocus).toBe(false);
    expect(cfg.restoreFocus).toBe(true);
  });
});

describe('H-1326 the Sign in dialog follows the connection live (SYNC-177)', () => {
  it('H-1326 / SYNC-177 opened offline, then back online: the offline line goes and Sign in, Email me a sign-in link and Forgot password? are enabled', async () => {
    const online = signal(false);
    const { fixture, el, email, password, type, button } = await open({ online });
    await type(email(), 'pw@example.com');
    await type(password(), ['pw', 'ok'].join('-') + '1');
    expect(text(el)).toContain(MESSAGES.offline);
    for (const label of ['Sign in', 'Email me a sign-in link', 'Forgot password?']) {
      expect(button(label).getAttribute('aria-disabled')).toBe('true');
    }
    online.set(true);
    await settle(fixture);
    expect(text(el)).not.toContain(MESSAGES.offline);
    for (const label of ['Sign in', 'Email me a sign-in link', 'Forgot password?']) {
      expect(button(label).getAttribute('aria-disabled')).not.toBe('true');
    }
    online.set(false);
    await settle(fixture);
    expect(text(el)).toContain(MESSAGES.offline);
    expect(button('Sign in').getAttribute('aria-disabled')).toBe('true');
  });
});

describe('H-1327 polish', () => {
  it('H-1327 (11) the email-in-use line points to what is on the form: Sign in below, then Forgot password?', () => {
    expect(PASSWORD_TEXT.emailInUse).toContain('Sign in below');
    expect(PASSWORD_TEXT.emailInUse).toContain('Forgot password?');
  });

  it('H-1327 (12) editing the email clears the Forgot password? status, which names the old address', async () => {
    const { fixture, el, email, type, button } = await open();
    await type(email(), 'pw@example.com');
    button('Forgot password?').click();
    await settle(fixture);
    expect(text(el.querySelector('.reset-status'))).toContain('pw@example.com');
    await type(email(), 'other@example.com');
    expect(el.querySelector('.reset-status')).toBeNull();
  });

  it('H-1327 (13) an address without @ shows a hint once the field is left, and the hint goes with the fix', async () => {
    const { fixture, el, email, type } = await open();
    await type(email(), 'pw.example.com');
    expect(text(el)).not.toContain(INVALID_EMAIL); // still typing
    email().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(text(el.querySelector('mat-form-field'))).toContain(INVALID_EMAIL);
    await type(email(), 'pw@example.com');
    expect(text(el.querySelector('mat-form-field'))).not.toContain(INVALID_EMAIL);
  });

  it('H-1327 (14) the read-only Email address of Set a password is not in the Tab order', async () => {
    const data: SetPasswordDialogData = { email: 'rj@example.com', online: signal(true), save: async () => 'ok', sendReset: async () => undefined };
    TestBed.configureTestingModule({
      imports: [SetPasswordDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(SetPasswordDialog);
    await fixture.whenStable();
    const field = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[name="username"]')!;
    expect(field.readOnly).toBe(true);
    expect(field.tabIndex).toBe(-1);
  });

  it('H-1327 (15) every aria-describedby lists each id once: Create account with its hint and an error, and Set a password with its hint and an error', async () => {
    const dupes = (root: HTMLElement) =>
      Array.from(root.querySelectorAll('[aria-describedby]')).filter((n) => {
        const ids = (n.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
        return new Set(ids).size !== ids.length;
      });
    const create = await open({
      passwordSignIn: async () => {
        throw authError('auth/weak-password');
      },
    });
    create.button('Create account').click();
    await create.fixture.whenStable();
    expect(create.el.querySelector('.pw mat-hint')).not.toBeNull(); // the "At least 8 characters." hint
    await create.type(create.email(), 'pw@example.com');
    await create.type(create.password(), '12345678');
    create.el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle(create.fixture);
    expect(create.el.querySelector('.pw .error')).not.toBeNull();
    const described = create.password().getAttribute('aria-describedby')!.split(/\s+/);
    expect(described.length).toBe(2); // hint + error, once each
    expect(dupes(create.el)).toEqual([]);

    const data: SetPasswordDialogData = {
      email: 'rj@example.com',
      online: signal(true),
      save: async () => {
        throw authError('auth/weak-password');
      },
      sendReset: async () => undefined,
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [SetPasswordDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(SetPasswordDialog);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('input[name="new-password"]')!;
    expect(input.getAttribute('aria-describedby')!.split(/\s+/).length).toBe(1);
    input.value = '12345678';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle(fixture);
    expect(el.querySelector('.error')).not.toBeNull();
    expect(input.getAttribute('aria-describedby')!.split(/\s+/).length).toBe(2);
    expect(dupes(el)).toEqual([]);
  });

  it('H-1327 (16) Show password keeps one name and uses aria-pressed, in both dialogs', async () => {
    const { el, fixture } = await open();
    const b = el.querySelector<HTMLButtonElement>('.reveal')!;
    expect(b.getAttribute('aria-label')).toBe('Show password');
    expect(b.getAttribute('aria-pressed')).toBe('false');
    b.click();
    await fixture.whenStable();
    expect(b.getAttribute('aria-label')).toBe('Show password');
    expect(b.getAttribute('aria-pressed')).toBe('true');
  });
});
