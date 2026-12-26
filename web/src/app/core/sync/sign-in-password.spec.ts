import { LiveAnnouncer } from '@angular/cdk/a11y';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enabledProviders } from '../../shared/sync/sync-types';
import { MESSAGES } from '../../shared/sync/sync-engine';
import {
  PASSWORD_TEXT,
  SEND_LINK_FAILED,
  SET_PASSWORD_TEXT,
  SetPasswordDialog,
  SignInDialog,
  type SetPasswordDialogData,
  passwordErrorText,
  resetLooksSent,
  type SignInDialogData,
} from './sync-dialogs';
import { AccountInfoDialog, PASSWORD_ROW_TEXT, type AccountInfoDialogData } from './account-dialogs';

/** SPEC-010 v0.37 section Q (H-1310, build H-1311): email + password sign-in. */

const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const buttons = (el: Element) => Array.from(el.querySelectorAll('button')).map((b) => text(b));
const authError = (code: string) => Object.assign(new Error(code), { code });

async function dialog(over: Partial<SignInDialogData> = {}, providers: readonly ('password' | 'email-link' | 'google')[] = ['password', 'email-link']) {
  const close = vi.fn();
  const data: SignInDialogData = {
    online: signal(true),
    providers: enabledProviders(providers),
    sendEmailLink: async () => undefined,
    passwordSignIn: async () => undefined,
    sendPasswordReset: async () => undefined,
    ...over,
  };
  TestBed.configureTestingModule({
    imports: [SignInDialog],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: { close } },
    ],
  });
  const fixture = TestBed.createComponent(SignInDialog);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const email = () => el.querySelector<HTMLInputElement>('input[name="email"]')!;
  const password = () => el.querySelector<HTMLInputElement>('input[name="password"]')!;
  const type = async (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const button = (label: string) => Array.from(el.querySelectorAll('button')).find((b) => text(b) === label)!;
  const click = async (label: string) => {
    button(label).click();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
  };
  const submit = async () => {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
  };
  return { fixture, el, email, password, type, button, click, submit, close };
}

describe('Email + password sign-in (SPEC-010 v0.37 SYNC-176…SYNC-181)', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));

  it('SYNC-177 / AC 119 the layout (RJ 2026-12-13): intro, Email address, Password with Show password, Email me a sign-in link and Sign in on one row (Sign in filled, on the right), Forgot password?, Create account', async () => {
    const { el, email, password } = await dialog();
    expect(text(el)).toContain(PASSWORD_TEXT.intro);
    expect(text(el.querySelector('h2'))).toBe('Sign in');
    expect(email().type).toBe('email');
    expect(email().getAttribute('autocomplete')).toBe('username');
    expect(password().type).toBe('password');
    expect(password().getAttribute('autocomplete')).toBe('current-password');
    expect(password().getAttribute('maxlength')).toBe('128');
    const labels = buttons(el).filter((b) => b !== 'Close' && b !== '');
    expect(labels).toEqual(['Email me a sign-in link', 'Sign in', 'Forgot password?', 'Create account']);
    const row = el.querySelector('.actions')!;
    expect(buttons(row)).toEqual(['Email me a sign-in link', 'Sign in']);
    expect(row.querySelector('.submit')!.classList).toContain('mat-mdc-unelevated-button');
    expect(row.querySelector('.link-button')!.classList).toContain('mat-mdc-outlined-button');
    expect(el.querySelector('[aria-label="Show password"]')?.getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelector('.or')).toBeNull(); // no Google: no divider
    expect(text(el.querySelector('.switch'))).toBe('New here? Create account');
  });

  it('SYNC-177 (e) (UI Sweep 2026-12-13, WCAG 2.4.3) on phones Sign in comes first in the DOM, as it sits on top, so Tab follows the visual order', async () => {
    const real = window.matchMedia;
    window.matchMedia = ((q: string) =>
      ({ matches: q.includes('40rem'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList) as typeof window.matchMedia;
    try {
      const { el } = await dialog();
      expect(buttons(el.querySelector('.actions')!)).toEqual(['Sign in', 'Email me a sign-in link']);
    } finally {
      window.matchMedia = real;
    }
  });

  it('SYNC-177 (b) Sign in is aria-disabled until there is an @ and a password, and the show button reveals the password', async () => {
    const { email, password, type, button, click, el } = await dialog();
    expect(button('Sign in').getAttribute('aria-disabled')).toBe('true');
    await type(email(), 'pw@example.com');
    expect(button('Sign in').getAttribute('aria-disabled')).toBe('true');
    await type(password(), 'x');
    expect(button('Sign in').getAttribute('aria-disabled')).not.toBe('true');
    el.querySelector<HTMLButtonElement>('[aria-label="Show password"]')!.click();
    await new Promise((r) => setTimeout(r));
    expect(password().type).toBe('text');
    // H-1327 (16): one pattern, a fixed name with aria-pressed (as the Dark theme button): the name never flips to "Hide password".
    expect(el.querySelector('[aria-label="Hide password"]')).toBeNull();
    expect(el.querySelector('[aria-label="Show password"]')?.getAttribute('aria-pressed')).toBe('true');
    void click;
  });

  it('SYNC-177 (b) / SYNC-179 a successful Sign in passes email and password to the service and closes with "password"', async () => {
    const calls: [string, string, boolean][] = [];
    const { email, password, type, submit, close } = await dialog({
      passwordSignIn: async (e, p, c) => {
        calls.push([e, p, c]);
      },
    });
    await type(email(), '  pw@example.com ');
    await type(password(), ' hunter22! ');
    await submit();
    expect(calls).toEqual([['pw@example.com', ' hunter22! ', false]]);
    expect(close).toHaveBeenCalledWith('password');
  });

  it('SYNC-179 (a) / AC 119 a wrong password keeps the dialog open with one line that never says which is wrong; the field is invalid and focused', async () => {
    const { el, email, password, type, submit, close } = await dialog({
      passwordSignIn: async () => {
        throw authError('auth/invalid-credential');
      },
    });
    await type(email(), 'pw@example.com');
    await type(password(), 'nope');
    await submit();
    expect(close).not.toHaveBeenCalled();
    expect(text(el.querySelector('.pw .error'))).toBe(PASSWORD_TEXT.mismatch);
    expect(password().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(password());
    expect(email().value).toBe('pw@example.com');
    expect(password().value).toBe('nope');
    // The first edit clears the line.
    await type(password(), 'nope2');
    expect(el.querySelector('.pw .error')).toBeNull();
  });

  it('SYNC-179 maps every Firebase code to its text', () => {
    for (const c of ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email']) {
      expect(passwordErrorText(authError(c), false)).toBe(PASSWORD_TEXT.mismatch);
    }
    expect(passwordErrorText(authError('auth/too-many-requests'), false)).toBe(PASSWORD_TEXT.tooMany);
    expect(passwordErrorText(authError('auth/too-many-requests'), true)).toBe(PASSWORD_TEXT.tooMany);
    expect(passwordErrorText(authError('auth/network-request-failed'), false)).toBe(PASSWORD_TEXT.signInFailed);
    expect(passwordErrorText(authError('auth/operation-not-allowed'), false)).toBe(PASSWORD_TEXT.signInFailed);
    expect(passwordErrorText(authError('auth/email-already-in-use'), true)).toBe(PASSWORD_TEXT.emailInUse);
    expect(passwordErrorText(authError('auth/invalid-email'), true)).toBe(PASSWORD_TEXT.invalidEmail);
    expect(passwordErrorText(authError('auth/weak-password'), true)).toBe(PASSWORD_TEXT.weak);
    expect(passwordErrorText(authError('auth/password-does-not-meet-requirements'), true)).toBe(PASSWORD_TEXT.weak);
    expect(passwordErrorText(new Error('chunk'), true)).toBe(PASSWORD_TEXT.createFailed);
    expect(resetLooksSent(authError('auth/user-not-found'))).toBe(true);
    expect(resetLooksSent(authError('auth/network-request-failed'))).toBe(false);
  });

  it('SYNC-178 / AC 120 Create account: same dialog, new title and fields, 8 characters needed, back to Sign in keeps both fields', async () => {
    const calls: [string, string, boolean][] = [];
    const { el, email, password, type, button, click, submit, close } = await dialog({
      passwordSignIn: async (e, p, c) => {
        calls.push([e, p, c]);
      },
    });
    await type(email(), 'new@example.com');
    await click('Create account');
    expect(text(el.querySelector('h2'))).toBe('Create account');
    expect(text(el)).toContain(PASSWORD_TEXT.createIntro);
    expect(text(el)).toContain(PASSWORD_TEXT.minHint);
    expect(email().value).toBe('new@example.com');
    expect(email().getAttribute('autocomplete')).toBe('email');
    expect(password().getAttribute('autocomplete')).toBe('new-password');
    expect(buttons(el)).not.toContain('Forgot password?');
    expect(buttons(el)).not.toContain('Email me a sign-in link');
    expect(text(el.querySelector('.switch'))).toBe('Already have an account? Sign in');
    await type(password(), '1234567');
    const create = () => Array.from(el.querySelectorAll<HTMLButtonElement>('button.submit'))[0];
    expect(create().getAttribute('aria-disabled')).toBe('true');
    await submit();
    expect(calls).toEqual([]);
    await type(password(), '12345678');
    expect(create().getAttribute('aria-disabled')).not.toBe('true');
    await submit();
    expect(calls).toEqual([['new@example.com', '12345678', true]]);
    expect(close).toHaveBeenCalledWith('password');
    void button;
  });

  it('SYNC-179 (c) an email already in use marks the email field, keeps the dialog open', async () => {
    const { el, email, password, type, click, submit } = await dialog({
      passwordSignIn: async () => {
        throw authError('auth/email-already-in-use');
      },
    });
    await click('Create account');
    await type(email(), 'pw@example.com');
    await type(password(), '12345678');
    await submit();
    expect(text(el.querySelector('.pw .error'))).toBe(PASSWORD_TEXT.emailInUse);
    expect(email().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(email());
  });

  it('SYNC-180 / AC 121 Forgot password?: no @ asks for the address; known and unknown addresses show the same status', async () => {
    const sent: string[] = [];
    const { el, email, type, click } = await dialog({
      sendPasswordReset: async (e) => {
        if (e === 'nobody@example.com') throw authError('auth/user-not-found');
        sent.push(e);
      },
    });
    await click('Forgot password?');
    expect(text(el.querySelector('.pw .error'))).toBe(PASSWORD_TEXT.forgotNeedsEmail);
    expect(document.activeElement).toBe(email());
    await type(email(), 'pw@example.com');
    await click('Forgot password?');
    expect(sent).toEqual(['pw@example.com']);
    expect(text(el.querySelector('.reset-status'))).toBe(PASSWORD_TEXT.resetSent('pw@example.com'));
    expect(el.querySelector('.reset-status')!.closest('[role="status"]')).not.toBeNull();
    await type(email(), 'nobody@example.com');
    await click('Forgot password?');
    expect(text(el.querySelector('.reset-status'))).toBe(PASSWORD_TEXT.resetSent('nobody@example.com'));
  });

  it('SYNC-180 (d) a failed reset shows the failure line', async () => {
    const { el, email, type, click } = await dialog({
      sendPasswordReset: async () => {
        throw authError('auth/network-request-failed');
      },
    });
    await type(email(), 'pw@example.com');
    await click('Forgot password?');
    expect(text(el.querySelector('.pw .error'))).toBe(PASSWORD_TEXT.resetFailed);
    expect(el.querySelector('.reset-status')).toBeNull();
  });

  it('SYNC-177 (d) Email me a sign-in link sends to the typed address and shows the sent state; Use a different email returns with the password cleared', async () => {
    const links: string[] = [];
    const { el, email, password, type, click } = await dialog({
      sendEmailLink: async (e) => {
        links.push(e);
      },
    });
    await type(email(), 'pw@example.com');
    await type(password(), ['pw', 'ok'].join('-') + '1');
    // RJ 2026-12-13: the first press makes the email link the active way: filled, password and Forgot password? hidden.
    await click('Email me a sign-in link');
    expect(links).toEqual([]);
    expect(el.querySelector('input[name="password"]')).toBeNull();
    expect(buttons(el)).not.toContain('Forgot password?');
    expect(el.querySelector('.link-button')!.classList).toContain('mat-mdc-unelevated-button');
    expect(el.querySelector('.submit')!.classList).toContain('mat-mdc-outlined-button');
    // UI Sweep 2026-12-13: the email link way says what to do next, as a status (screen readers hear the change).
    expect(text(el.querySelector('.link-hint'))).toBe(PASSWORD_TEXT.linkHint);
    expect(el.querySelector('.link-hint')!.getAttribute('role')).toBe('status');
    // Sign in goes back to the password; the link button again, then a second press sends.
    await click('Sign in');
    expect(password()).not.toBeNull();
    expect(links).toEqual([]);
    await click('Email me a sign-in link');
    await click('Email me a sign-in link');
    expect(links).toEqual(['pw@example.com']);
    expect(text(el)).toContain('We sent a link to pw@example.com.');
    expect(el.querySelector('input[name="password"]')).toBeNull();
    await click('Use a different email');
    expect(email().value).toBe('pw@example.com');
    expect(el.querySelector('input[name="password"]')).toBeNull(); // still the email link way
    await click('Sign in');
    expect(password().value).toBe('');
  });

  it('SYNC-177 (d) (H-1323) on the email link way, Enter in Email address sends the link and does not go back to the password', async () => {
    const links: string[] = [];
    const { el, email, type, click, fixture } = await dialog({
      sendEmailLink: async (e) => {
        links.push(e);
      },
    });
    await type(email(), 'pw@example.com');
    await click('Email me a sign-in link');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    email().dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true); // no implicit submission through Sign in
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
    expect(links).toEqual(['pw@example.com']);
    expect(text(el)).toContain('We sent a link to pw@example.com.');
  });

  it('SYNC-006 / SPEC-010 AC 128 / H-1420 Shell finding 5: on the email link way, an address that is not valid shows "Enter a valid email address." on the field, announced; nothing is sent; the first edit clears it', async () => {
    const links: string[] = [];
    const { el, email, type, click } = await dialog({
      sendEmailLink: async (e) => {
        links.push(e);
      },
    });
    const announce = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce');
    await click('Email me a sign-in link'); // the email link way
    await type(email(), 'rj@');
    email().focus();
    await click('Email me a sign-in link'); // aria-disabled (disabledInteractive) but still takes the press
    expect(links).toEqual([]);
    const err = el.querySelector('.error')!;
    expect(text(err)).toBe('Enter a valid email address.');
    expect(email().getAttribute('aria-invalid')).toBe('true');
    expect(email().getAttribute('aria-describedby')).toBe(err.id);
    expect(announce).toHaveBeenCalledWith('Enter a valid email address.', 'polite');
    await type(email(), 'rj@example.com');
    expect(el.querySelector('.error')).toBeNull();
    await click('Email me a sign-in link');
    expect(links).toEqual(['rj@example.com']);
  });

  it('SYNC-177 (b) on the password way, Enter in Email address still submits Sign in', async () => {
    const { email, password, type } = await dialog();
    await type(email(), 'pw@example.com');
    await type(password(), ['pw', 'ok'].join('-') + '1');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    email().dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
  });

  it('SYNC-177 (d) a failed link send shows the SYNC-006 failure text and stays on the form', async () => {
    const { el, email, type, click } = await dialog({
      sendEmailLink: async () => {
        throw new Error('offline');
      },
    });
    await type(email(), 'pw@example.com');
    await click('Email me a sign-in link');
    await click('Email me a sign-in link');
    expect(text(el)).toContain(SEND_LINK_FAILED);
    expect(email()).not.toBeNull();
  });

  it('SYNC-177 offline: Sign in, Forgot password? and Email me a sign-in link are all aria-disabled', async () => {
    const { email, password, type, button } = await dialog({ online: signal(false) });
    await type(email(), 'pw@example.com');
    await type(password(), ['pw', 'ok'].join('-') + '1');
    for (const label of ['Sign in', 'Forgot password?', 'Email me a sign-in link']) {
      expect(button(label).getAttribute('aria-disabled')).toBe('true');
    }
  });

  it('SYNC-186 (c), (f) Password is a real password input (current-password) and is cleared when the dialog closes; nothing is stored', async () => {
    const { password, type } = await dialog();
    expect(password().type).toBe('password');
    expect(password().getAttribute('autocomplete')).toBe('current-password');
    await type(password(), ['Secret', 'Pw', '123'].join('-'));
    const typed = password();
    const stored = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
    expect(stored).not.toContain(['Secret', 'Pw', '123'].join('-'));
    TestBed.resetTestingModule();
    expect(typed.value).toBe('');
  });

  it('SYNC-006 unchanged without the password provider: no password field', async () => {
    const { el } = await dialog({}, ['email-link']);
    expect(el.querySelector('input[name="password"]')).toBeNull();
    expect(buttons(el)).toContain('Send link');
  });

  it('SYNC-177 (e) Google follows the email link button when enabled', async () => {
    const { el } = await dialog({}, ['password', 'email-link', 'google']);
    const labels = buttons(el).filter((b) => b !== 'Close' && b !== '');
    expect(labels).toEqual(['Email me a sign-in link', 'Sign in', 'Forgot password?', 'Continue with Google', 'Create account']);
    expect(text(el.querySelector('.or'))).toBe('or');
  });
});

describe('Account Information Password row (SPEC-010 v0.37 SYNC-181)', () => {
  async function info(over: Partial<AccountInfoDialogData> = {}) {
    const data: AccountInfoDialogData = {
      username: signal('RJ'),
      online: signal(true),
      deletionError: signal(null),
      editUsername: async () => undefined,
      deleteAccount: async () => undefined,
      ...over,
    };
    TestBed.configureTestingModule({ imports: [AccountInfoDialog], providers: [{ provide: MAT_DIALOG_DATA, useValue: data }] });
    const fixture = TestBed.createComponent(AccountInfoDialog);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('AC 123 shows Password, the line and Set a new password; a press calls the reset once', async () => {
    let calls = 0;
    const { el, fixture } = await info({
      sendPasswordReset: async () => {
        calls++;
      },
    });
    const row = el.querySelector('.password-row')!;
    expect(text(row.querySelector('h3'))).toBe('Password');
    expect(text(row)).toContain(PASSWORD_ROW_TEXT.line);
    const b = row.querySelector<HTMLButtonElement>('button')!;
    expect(text(b)).toBe(PASSWORD_ROW_TEXT.button);
    expect(b.getAttribute('aria-label')).toBe(PASSWORD_ROW_TEXT.buttonName);
    b.click();
    await fixture.whenStable();
    expect(calls).toBe(1);
  });

  it('SYNC-181 / H-2164 a second press right after the first has been sent sends no second email; after a second it works again', async () => {
    let calls = 0;
    const { el, fixture } = await info({
      sendPasswordReset: async () => {
        calls++;
      },
    });
    const b = el.querySelector<HTMLButtonElement>('.password-row button')!;
    document.body.appendChild(el);
    b.focus();
    b.click();
    await new Promise((r) => setTimeout(r, 20));
    await fixture.whenStable();
    expect(calls).toBe(1);
    expect(text(b)).toBe(PASSWORD_ROW_TEXT.button); // sent: no longer "Sending…"
    expect([b.getAttribute('aria-disabled'), b.disabled, document.activeElement === b]).toEqual(['true', false, true]);
    b.click();
    await fixture.whenStable();
    expect(calls).toBe(1);
    await new Promise((r) => setTimeout(r, 1050));
    await fixture.whenStable();
    expect(b.getAttribute('aria-disabled')).not.toBe('true');
    b.click();
    await fixture.whenStable();
    expect(calls).toBe(2);
    el.remove();
  });

  it('AC 123 offline the button is aria-disabled and a press does nothing', async () => {
    let calls = 0;
    const { el, fixture } = await info({
      online: signal(false),
      sendPasswordReset: async () => {
        calls++;
      },
    });
    const b = el.querySelector<HTMLButtonElement>('.password-row button')!;
    expect(b.getAttribute('aria-disabled')).toBe('true');
    b.click();
    await fixture.whenStable();
    expect(calls).toBe(0);
  });

  it('without the password provider there is no Password row', async () => {
    const { el } = await info();
    expect(el.querySelector('.password-row')).toBeNull();
  });
});

describe('Account Information prices switch (SPEC-010 SYNC-187 (a), SPEC-021 PRICE-080 / AC 19, H-1513)', () => {
  function open(on: boolean, online = true) {
    const showPrices = signal(on);
    const setShowPrices = vi.fn((v: boolean) => showPrices.set(v));
    const data: AccountInfoDialogData = {
      username: signal('RJ Smith'),
      online: signal(online),
      deletionError: signal(null),
      editUsername: async () => undefined,
      deleteAccount: async () => undefined,
      showPrices,
      setShowPrices,
    };
    TestBed.configureTestingModule({ imports: [AccountInfoDialog], providers: [{ provide: MAT_DIALOG_DATA, useValue: data }] });
    const fixture = TestBed.createComponent(AccountInfoDialog);
    fixture.detectChanges();
    const sw = () => fixture.nativeElement.querySelector('[role="switch"]') as HTMLButtonElement;
    return { fixture, sw, setShowPrices };
  }

  it('SYNC-187 (a) / SPEC-010 AC 132 / AC 19: "Show TCGplayer prices" is a native button switch, on by default; a press turns it off at once', () => {
    const { fixture, sw, setShowPrices } = open(true);
    expect(sw().tagName).toBe('BUTTON');
    expect(text(fixture.nativeElement.querySelector(`label[for="${sw().id}"]`))).toBe('Show TCGplayer prices');
    expect(sw().getAttribute('aria-checked')).toBe('true');
    sw().click();
    fixture.detectChanges();
    expect(setShowPrices).toHaveBeenCalledWith(false);
    expect(sw().getAttribute('aria-checked')).toBe('false');
    sw().click();
    fixture.detectChanges();
    expect(setShowPrices).toHaveBeenLastCalledWith(true);
  });

  it('SYNC-187 (e): the switch works offline', () => {
    const { sw, setShowPrices } = open(true, false);
    expect(sw().disabled).toBe(false);
    expect(sw().getAttribute('aria-disabled')).toBeNull();
    sw().click();
    expect(setShowPrices).toHaveBeenCalledWith(false);
  });
});

describe('Set a password, required (SPEC-010 v0.38 SYNC-185)', () => {
  async function setPw(over: Partial<SetPasswordDialogData> = {}) {
    const close = vi.fn();
    const data: SetPasswordDialogData = {
      email: 'rj@example.com',
      online: signal(true),
      save: async () => 'ok',
      sendReset: async () => undefined,
      ...over,
    };
    TestBed.configureTestingModule({
      imports: [SetPasswordDialog],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    const fixture = TestBed.createComponent(SetPasswordDialog);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = () => el.querySelector<HTMLInputElement>('input[name="new-password"]')!;
    const settle = async () => {
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r));
      await fixture.whenStable();
    };
    const type = async (v: string) => {
      input().value = v;
      input().dispatchEvent(new Event('input'));
      await settle();
    };
    const button = (label: string) => Array.from(el.querySelectorAll('button')).find((b) => text(b) === label)!;
    const click = async (label: string) => {
      button(label).click();
      await settle();
    };
    return { el, input, type, button, click, close, settle };
  }

  it('AC 125 the layout: title, the text with the email, New password (new-password, 128 max, hint), Sign out and Save password; no Close', async () => {
    const { el, input } = await setPw();
    expect(text(el.querySelector('h2'))).toBe('Set a password');
    expect(text(el)).toContain(SET_PASSWORD_TEXT.intro('rj@example.com'));
    expect(input().type).toBe('password');
    expect(input().getAttribute('autocomplete')).toBe('new-password');
    expect(input().getAttribute('maxlength')).toBe('128');
    expect(text(el)).toContain(PASSWORD_TEXT.minHint);
    const labels = buttons(el).filter((b) => b !== '');
    expect(labels).toEqual(['Sign out', 'Save password']);
  });

  it('AC 125 Save password needs 8 characters, then sends the password and closes with "saved"', async () => {
    const saved: string[] = [];
    const { type, button, click, close } = await setPw({
      save: async (p) => {
        saved.push(p);
        return 'ok';
      },
    });
    await type('1234567');
    expect(button('Save password').getAttribute('aria-disabled')).toBe('true');
    await click('Save password');
    expect(saved).toEqual([]);
    await type('12345678');
    await click('Save password');
    expect(saved).toEqual(['12345678']);
    expect(close).toHaveBeenCalledWith('saved');
  });

  it('SYNC-185 (b), (d) a weak password and other failures show their line; the field is invalid', async () => {
    let err: unknown = authError('auth/weak-password');
    const { el, type, click, input } = await setPw({
      save: async () => {
        throw err;
      },
    });
    await type('12345678');
    await click('Save password');
    expect(text(el.querySelector('.error'))).toBe(PASSWORD_TEXT.weak);
    expect(input().getAttribute('aria-invalid')).toBe('true');
    err = authError('auth/network-request-failed');
    await type('123456789');
    await click('Save password');
    expect(text(el.querySelector('.error'))).toBe(SET_PASSWORD_TEXT.failed);
  });

  it('AC 127 an older session: Email me the link sends the reset to the signed-in address, then Done closes with "link-sent"', async () => {
    let resets = 0;
    const { el, type, click, close } = await setPw({
      save: async () => 'needs-recent-sign-in',
      sendReset: async () => {
        resets++;
      },
    });
    await type('12345678');
    await click('Save password');
    expect(text(el)).toContain(SET_PASSWORD_TEXT.recent('rj@example.com'));
    expect(el.querySelector('input')).toBeNull();
    expect(buttons(el)).toEqual(['Sign out', 'Email me the link']);
    await click('Email me the link');
    expect(resets).toBe(1);
    expect(text(el)).toContain(SET_PASSWORD_TEXT.recentSent('rj@example.com'));
    expect(buttons(el)).toEqual(['Done']);
    await click('Done');
    expect(close).toHaveBeenCalledWith('link-sent');
  });

  it('SYNC-186 (c), (f) the new password is a real password input with autocomplete, and is cleared when the dialog closes', async () => {
    const TestBedRef = TestBed;
    const { input, type } = await setPw();
    expect(input().type).toBe('password');
    expect(input().getAttribute('autocomplete')).toBe('new-password');
    await type(['Secret', 'Pw', '123'].join('-'));
    const typed = input();
    expect(typed.value).toBe(['Secret', 'Pw', '123'].join('-'));
    TestBedRef.resetTestingModule(); // destroys the dialog, as a close does
    expect(typed.value).toBe('');
  });

  it('SYNC-185 (e) Sign out closes with "sign-out"', async () => {
    const { click, close } = await setPw();
    await click('Sign out');
    expect(close).toHaveBeenCalledWith('sign-out');
  });

  it('SYNC-185 (e) (UI Sweep 2026-12-13 P1) offline: "You\'re offline." shows, Save password and Sign out are aria-disabled and a Sign out press does not close the dialog', async () => {
    const { el, type, button, click, close } = await setPw({ online: signal(false) });
    await type('12345678');
    expect(text(el.querySelector('[role="status"]'))).toBe(MESSAGES.offline);
    expect(button('Save password').getAttribute('aria-disabled')).toBe('true');
    expect(button('Sign out').getAttribute('aria-disabled')).toBe('true');
    await click('Sign out');
    expect(close).not.toHaveBeenCalled();
  });
});
