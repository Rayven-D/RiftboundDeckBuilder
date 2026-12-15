import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  Injector,
  Signal,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogClose,
  MatDialogRef,
  type MatDialogConfig,
} from '@angular/material/dialog';
import { MatFormField, MatHint, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { NgTemplateOutlet } from '@angular/common';
import type { ErrorStateMatcher } from '@angular/material/core';
import type { AuthProviderInfo } from '../../shared/sync/sync-types';
import { MESSAGES } from '../../shared/sync/sync-engine';
import { unsyncedWarning } from '../../shared/sync/status-text';
import { Icon } from '../../shared/icon';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { dialogConfig } from '../../shared/dialog/dialog-sizes';

/**
 * SPEC-010 dialogs: sign in (SYNC-003, SYNC-006), sign out (SYNC-090), delete account (SYNC-095). There is
 * no Combine dialog (SYNC-049, v0.8). Small Angular Material dialogs in the style of the import dialog.
 */

export interface SignInDialogData {
  /** Live connection state (SYNC-177, H-1326): the dialog follows it while open, as Sign out and Set a password do. */
  online: Signal<boolean>;
  /** SYNC-006: enabled providers, in button order (build config `authProviders`). */
  providers: AuthProviderInfo[];
  sendEmailLink: (email: string) => Promise<void>;
  /**
   * SYNC-177 / SYNC-178 (v0.37): the Firebase step of a password sign-in (`create` false) or account creation. Resolves
   * once Auth has signed in, then the dialog closes with 'password' and the service finishes the sign-in. Rejects with
   * the Firebase error, whose code picks the SYNC-179 text. Absent when `password` is not an enabled provider.
   */
  passwordSignIn?: (email: string, password: string, create: boolean) => Promise<void>;
  /** SYNC-180 (v0.37): Firebase's password reset email. Rejects with the Firebase error. */
  sendPasswordReset?: (email: string) => Promise<void>;
}

/** SPEC-010 v0.37 (SYNC-177…SYNC-180) strings, *default, proposed* (Open question 33). */
export const PASSWORD_TEXT = {
  intro: "Sign in to import your cards and decks. They're saved to your account, so you'll see them on any device you sign in on.",
  createIntro: 'Make an account with your email and a password. You can also sign in with an email link any time.',
  minHint: 'At least 8 characters.',
  mismatch: "That email and password don't match. Try again, use Forgot password?, or email yourself a sign-in link.",
  tooMany: 'Too many tries. Wait a few minutes, or email yourself a sign-in link.',
  emailInUse: 'An account already uses this email. Choose Sign in below, then Forgot password? to set a password.', // H-1327 (11)
  invalidEmail: 'Enter a valid email address.',
  weak: 'Choose a longer password, at least 8 characters.',
  signInFailed: "Couldn't sign in. Check your connection, then try again.",
  createFailed: "Couldn't create the account. Check your connection, then try again.",
  forgotNeedsEmail: 'Enter your email address, then choose Forgot password? again.',
  resetFailed: "Couldn't send the email. Check the address and your connection, then try again.",
  linkHint: 'Enter your email, then choose Email me a sign-in link again. The link signs you in, no password needed.',
  resetSent: (address: string) => `If an account uses ${address}, we sent it a link to set a new password. Check your spam folder too.`,
} as const;

/** SYNC-178: the shortest password Create account takes, and the most any password field takes. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Firebase error code (duck-typed), '' when there is none. */
function authCode(e: unknown): string {
  return typeof e === 'object' && e !== null && typeof (e as { code?: unknown }).code === 'string' ? (e as { code: string }).code : '';
}

/** SYNC-179: the line under the form for a failed sign in (`create` false) or Create account. */
export function passwordErrorText(e: unknown, create: boolean): string {
  const c = authCode(e);
  if (c === 'auth/too-many-requests') return PASSWORD_TEXT.tooMany;
  if (create) {
    if (c === 'auth/email-already-in-use') return PASSWORD_TEXT.emailInUse;
    if (c === 'auth/invalid-email') return PASSWORD_TEXT.invalidEmail;
    if (c === 'auth/weak-password' || c === 'auth/password-does-not-meet-requirements') return PASSWORD_TEXT.weak;
    return PASSWORD_TEXT.createFailed;
  }
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email', 'auth/invalid-login-credentials'].includes(c)) {
    return PASSWORD_TEXT.mismatch;
  }
  return PASSWORD_TEXT.signInFailed;
}

/** SYNC-180 (c): a reset to an unknown or malformed address reads as sent, so it never tells whether an account exists. */
export function resetLooksSent(e: unknown): boolean {
  return ['auth/user-not-found', 'auth/invalid-email'].includes(authCode(e));
}

/**
 * SYNC-003 (v0.8): no warning about legacy local data; the first sign-in clears it silently (SYNC-048). v0.14
 * (H-176, RJ H-178 decision 7): the last sentence tells a new user that this one Sign in also creates the account.
 */
export const SIGN_IN_INTRO = "We'll email you a sign-in link. New here? That creates your account."; // H-1420 S6

/** H-1420 Shell finding 5: Send link with an address that can't be one shows this under the field. */
export const INVALID_EMAIL = 'Enter a valid email address.';

/** H-1420 Shell finding 5: something@something.something, no spaces. Firebase does the real check. */
export function looksLikeEmail(address: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address);
}

/**
 * H-1325: the Sign in dialog's open config. Material's own `autoFocus: 'first-tabbable'` runs when the enter animation
 * ends, which can be after a fast typist has submitted a wrong password and the error focus has landed in Password; it
 * would then pull focus back to Email address. So Material does not focus, and the dialog focuses its first control once,
 * on its first render, unless the user has already typed or submitted (`SignInDialog.openingFocus`).
 */
export function signInDialogConfig(data: SignInDialogData, trigger?: HTMLElement): MatDialogConfig<SignInDialogData> {
  return dialogConfig('medium', { data, autoFocus: false, restoreFocus: trigger ?? true });
}

/** Per-instance id for the send-failure line (aria-describedby target). */
let signInDialogSeq = 0;

/**
 * SYNC-006 (v0.10, H-105): a failed Send link shows this under the field, never the SYNC-005 sign-in text
 * (`MESSAGES.signInFailed`). Kept beside the dialog: the engine never shows it (the send rejects to the caller).
 */
export const SEND_LINK_FAILED = "Couldn't send the link. Check the address and your connection, then try again.";

/** SYNC-006 sent state (v0.10, H-140; H-1420 S7): the sentence after the address, and the spam hint. */
export const SENT_TAIL = 'Open it on this device.';
export const SPAM_HINT = 'Not there? Check spam.';

/** SYNC-104 (f): the sign-in dialog's age line (no age check, no date-of-birth field). */
export const AGE_LINE = 'For ages 16 and over.';

/**
 * SYNC-003 / SYNC-006 (v0.10, brain/04-UI/Brief H-104 H-106 H-124.md). (a) Email link as the only provider:
 * no provider button, the email form shows at once and `autoFocus: 'first-tabbable'` puts focus in the field.
 * (b) Two or more providers: one outlined button each; "Sign in with an email link" reveals the form and moves
 * focus into the field, so Send link is the only filled button. Closes with 'google' to start the Google popup,
 * or nothing.
 */
@Component({
  selector: 'app-sign-in-dialog',
  imports: [
    DialogShell,
    MatDialogClose,
    MatButton,
    MatFormField,
    MatLabel,
    MatInput,
    MatIconButton,
    MatSuffix,
    MatHint,
    Icon,
    NgTemplateOutlet,
  ],
  template: `
    <app-dialog-shell [title]="create() ? 'Create account' : 'Sign in'">
      @if (!sent()) {
        <!-- H-1420 SHELL-C1: the intro hides once the link is sent (the sent line is the focus). -->
        <p>{{ hasPassword ? (create() ? pw.createIntro : pw.intro) : intro }}</p>
      }
      @if (!data.online()) {
        <p class="note" role="status">{{ offline }}</p>
      }
      @if (hasPassword) {
        @if (!sent()) {
          <!-- SYNC-177 / SYNC-178 (v0.37): email + password, then Forgot password?, the email link, Google, and the
               Create account / Sign in switch. novalidate: as the email form, the dialog's own text is the feedback. -->
          <form class="pw" novalidate (submit)="onSubmit($event)">
            <mat-form-field appearance="outline" subscriptSizing="dynamic" hideRequiredMarker>
              <mat-label>Email address</mat-label>
              <input
                #emailInput
                matInput
                type="email"
                name="email"
                [attr.autocomplete]="create() ? 'email' : 'username'"
                required
                [value]="email()"
                [errorStateMatcher]="emailErrorMatcher"
                [aria-describedby]="emailError() ? pwErrorId : ''"
                (input)="onEmail($event)"
                (blur)="emailLeft.set(true)"
                (keydown.enter)="onEmailEnter($event)"
              />
              <!-- H-1327 (13): Sign in stays disabled until the address has an @; once the field is left, say why. -->
              @if (emailLeft() && email() && !email().includes('@') && !emailError()) {
                <mat-hint>{{ invalidEmail }}</mat-hint>
              }
            </mat-form-field>
            @if (!linkMode()) {
            <mat-form-field appearance="outline" subscriptSizing="dynamic" hideRequiredMarker>
              <mat-label>Password</mat-label>
              <input
                #passwordInput
                matInput
                [type]="showPassword() ? 'text' : 'password'"
                name="password"
                [attr.autocomplete]="create() ? 'new-password' : 'current-password'"
                [attr.maxlength]="passwordMax"
                required
                [value]="password()"
                [errorStateMatcher]="passwordErrorMatcher"
                [aria-describedby]="passwordDescribedBy()"
                (input)="onPassword($event)"
              />
              <button
                matIconButton
                matSuffix
                type="button"
                class="reveal"
                aria-label="Show password"
                [attr.aria-pressed]="showPassword()"
                (click)="showPassword.set(!showPassword())"
              >
                <app-icon [name]="showPassword() ? 'visibility_off' : 'visibility'" />
              </button>
              @if (create()) {
                <mat-hint [id]="hintId">{{ pw.minHint }}</mat-hint>
              }
            </mat-form-field>
            }
            <!-- RJ 2026-12-13: Email me a sign-in link and Sign in on one line, at opposite ends (Sign in on the right).
                 The link button first makes the email link the active way (filled, password and Forgot password?
                 hidden); pressed again it sends. Sign in then goes back to the password. -->
            @if (linkMode()) {
              <p class="link-hint" role="status">{{ pw.linkHint }}</p>
            }
            <!-- The DOM order follows the visual order (Tab, WCAG 2.4.3): link then Sign in on desktop, Sign in on top on phones. -->
            <div class="actions">
              @if (phone()) {
                <ng-container [ngTemplateOutlet]="submitTpl" />
                <ng-container [ngTemplateOutlet]="linkTpl" />
              } @else {
                <ng-container [ngTemplateOutlet]="linkTpl" />
                <ng-container [ngTemplateOutlet]="submitTpl" />
              }
            </div>
            <ng-template #linkTpl>
              @if (hasLink && !create()) {
                <button
                  [matButton]="linkMode() ? 'filled' : 'outlined'"
                  type="button"
                  class="link-button"
                  [class.active]="linkMode()"
                  [disabled]="linkMode() ? !canSend() : sending() || !data.online()"
                  disabledInteractive
                  [attr.aria-describedby]="error() ? errorId : null"
                  (click)="onLinkButton()"
                >
                  {{ sending() ? 'Sending…' : 'Email me a sign-in link' }}
                </button>
              }
            </ng-template>
            <ng-template #submitTpl>
              <button
                [matButton]="linkMode() ? 'outlined' : 'filled'"
                type="submit"
                class="send submit"
                [disabled]="linkMode() ? false : !canSubmit()"
                disabledInteractive
                (click)="onSubmitButton($event)"
              >
                {{ submitLabel() }}
              </button>
            </ng-template>
            @if (error(); as err) {
              <p class="error" [id]="errorId"><app-icon name="error" />{{ err }}</p>
            }
            @if (pwError(); as err) {
              <p class="error" [id]="pwErrorId"><app-icon name="error" />{{ err }}</p>
            }
          </form>
          <!-- Persistent live region for Forgot password? (status, not an error). -->
          <div role="status">
            @if (resetStatus(); as s) {
              <p class="note reset-status">{{ s }}</p>
            }
          </div>
          @if (!create()) {
            @if (!linkMode()) {
            <div class="links">
              <button matButton type="button" class="forgot" [disabled]="resetting() || !data.online()" disabledInteractive (click)="forgot()">
                {{ resetting() ? 'Sending…' : 'Forgot password?' }}
              </button>
            </div>
            }
            @if (hasGoogle) {
              <p class="or" aria-hidden="true"><span>or</span></p>
              <div class="alt">
                <button matButton="outlined" type="button" [disabled]="!data.online()" [mat-dialog-close]="'google'">
                  Continue with Google
                </button>
              </div>
            }
            <p class="switch">New here? <button matButton type="button" (click)="setCreate(true)">Create account</button></p>
          } @else {
            <p class="switch">Already have an account? <button matButton type="button" (click)="setCreate(false)">Sign in</button></p>
          }
        }
      } @else if (!emailOnly) {
        <div class="providers">
          @for (p of data.providers; track p.id) {
            @if (p.id === 'google') {
              <button matButton="outlined" type="button" [disabled]="!data.online()" [mat-dialog-close]="'google'">
                {{ p.label }}
              </button>
            } @else {
              <button matButton="outlined" type="button" [disabled]="!data.online()" (click)="reveal()">
                {{ p.label }}
              </button>
            }
          }
        </div>
      }
      <!-- With a password (v0.37) only the sent state of the email link shows here; the password form holds the field. -->
      @if (showEmail() && (!hasPassword || sent())) {
        @if (sent()) {
          <!-- H-140 (SYNC-006 sent state): one block in the order you act on it. The sent line takes focus
               after Send link (the focused button is gone with the form); role="status" announces the
               "new" line after Send again, which keeps focus. -->
          <div class="sent">
            <p #sentLine class="sent-line" role="status" tabindex="-1">
              <!-- H-1420 S7 / S7b: "We sent a link to {email}. Open it on this device." / "We sent a new link to {email}." -->
              We sent a {{ resent() ? 'new ' : '' }}link to <strong>{{ email() }}</strong>.{{ resent() ? '' : ' ' + sentTail }}
            </p>
            <p class="note">{{ spamHint }}</p>
            <div class="sent-actions">
              <button
                matButton
                type="button"
                class="resend"
                [disabled]="sending()"
                disabledInteractive
                [attr.aria-describedby]="error() ? errorId : null"
                (click)="sendAgain()"
              >
                {{ sending() ? 'Sending…' : 'Send again' }}
              </button>
              <button matButton type="button" [disabled]="sending()" disabledInteractive (click)="useDifferentEmail()">
                Use a different email
              </button>
            </div>
            <!-- Persistent live region: a Send again failure is announced once, politely (no field to mark). -->
            <div role="status">
              @if (error(); as err) {
                <p class="error" [id]="errorId"><app-icon name="error" />{{ err }}</p>
              }
            </div>
          </div>
        } @else {
          <!-- novalidate: Send link uses disabledInteractive, so the browser's own validation bubble must not
               pop on a click or Enter; the dialog's own text is the only feedback (H-1420 Shell finding 5: an
               address that can't be one shows "Enter a valid email address." under the field). -->
          <form class="email" novalidate (submit)="send($event)">
            <mat-form-field
              appearance="outline"
              subscriptSizing="dynamic"
              hideRequiredMarker
              [class.send-failed]="!!error()"
            >
              <mat-label>Email address</mat-label>
              <input
                #emailInput
                matInput
                type="email"
                autocomplete="email"
                required
                [value]="email()"
                [errorStateMatcher]="sendFailedMatcher"
                [aria-describedby]="error() ? errorId : ''"
                (input)="onEmail($event)"
              />
            </mat-form-field>
            <button matButton="filled" type="submit" class="send" [disabled]="!canSend()" disabledInteractive>
              {{ sending() ? 'Sending…' : 'Send link' }}
            </button>
            @if (error(); as err) {
              <p class="error" [id]="errorId"><app-icon name="error" />{{ err }}</p>
            }
          </form>
        }
      }
      <!-- SYNC-104 (c, f), H-180: the age line and the Privacy notice link under the form, in every state (form and
           sent). The link opens a new tab, so a sign-in in progress is not lost. -->
      <p class="fine-print">
        {{ ageLine }}
        <a href="/privacy" target="_blank" rel="noopener" [attr.aria-describedby]="newTabId">Privacy notice</a>
        <span class="visually-hidden" [id]="newTabId">Opens in a new tab.</span>
      </p>
      <ng-container dialogActions>
        <button matButton type="button" mat-dialog-close>Close</button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .providers { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-3) 0; }
    /* H-139: room below Send link (48px touch target on a 40px button) so its focus ring is not clipped. */
    .email { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); padding-bottom: var(--space-1); }
    .email mat-form-field { flex: 1 1 16rem; }
    /* The label swaps to "Sending…": a min-width keeps the button the same width on desktop (H-106). */
    .send { min-width: 7.5rem; }
    /* H-106: icon + danger text, the import dialog's pattern; flex-start keeps the icon on line 1 when it wraps. */
    .error {
      flex-basis: 100%;
      display: flex;
      align-items: flex-start;
      gap: var(--space-1);
      margin: var(--space-2) 0 0;
      color: var(--color-danger);
      font-size: var(--font-size-sm);
    }
    .error app-icon { flex: none; }
    .note { color: var(--color-text-muted); }
    .link-hint { margin: 0; color: var(--color-text-muted); font-size: var(--font-size-sm); }
    /* SYNC-104 (c, f): the age line and the Privacy notice link, small and muted under the form. */
    .fine-print { margin: var(--space-3) 0 0; color: var(--color-text-muted); font-size: var(--font-size-sm); }
    .visually-hidden { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); white-space: nowrap; }
    /* H-140 sent state. */
    .sent-line { outline: none; } /* focused by script only (not a control); the H-139 ring is for controls */
    .sent-line strong { font-weight: 600; overflow-wrap: anywhere; }
    /* Text buttons pulled left by their 12px padding so the labels line up with the paragraphs. */
    .sent-actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-inline-start: calc(-1 * var(--space-3));
      padding-bottom: var(--space-1); /* the last button's focus ring stays clear of the scroll edge */
    }
    /* Sending… is shorter than Send again: a min-width keeps the width, start-aligned so the label stays put. */
    .resend { min-width: 6rem; justify-content: flex-start; }
    .sent .error { margin: var(--space-2) 0 0; }
    /* SYNC-177 (v0.37): the password form stacks its two fields, the filled button under them. */
    .pw { display: flex; flex-direction: column; align-items: stretch; gap: var(--space-3); padding-bottom: var(--space-1); }
    .actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2); }
    .actions .submit { margin-inline-start: auto; }
    .pw .error { margin: 0; }
    .reset-status { margin: var(--space-2) 0 0; }
    /* Text buttons pulled left by their 12px padding so the labels line up with the paragraphs (as .sent-actions). */
    .links { margin: var(--space-1) 0 0 calc(-1 * var(--space-3)); }
    .or { display: flex; align-items: center; gap: var(--space-2); margin: var(--space-3) 0; color: var(--color-text-muted); font-size: var(--font-size-sm); }
    .or::before, .or::after { content: ''; flex: 1; border-top: 1px solid var(--color-border); }
    .alt { display: flex; flex-wrap: wrap; gap: var(--space-2); padding-bottom: var(--space-1); }
    .switch { display: flex; flex-wrap: wrap; align-items: center; gap: 0; margin: var(--space-3) 0 0; }
    .switch button { margin-inline-start: calc(-1 * var(--space-1)); }
    /* H-124: phones get a full-width field with a full-width Send link below it. */
    @media (max-width: 40rem) {
      .email { flex-direction: column; align-items: stretch; gap: var(--space-3); }
      .email mat-form-field { flex: none; }
      .error { margin: 0; }
      /* H-140: two labels plus the gap don't fit in 280px; stacked, the 48px touch targets give the spacing. */
      .sent-actions { flex-direction: column; align-items: flex-start; gap: 0; }
      /* Full width on phones: the form is a column (stretch), the alt row wraps (100% basis). */
      /* Phones: one full-width button per row, Sign in on top. */
      .actions { flex-direction: column; align-items: stretch; }
      .actions .submit { margin-inline-start: 0; }
      .alt button { flex: 1 1 100%; }
    }
  `,
})
export class SignInDialog {
  protected readonly data = inject<SignInDialogData>(MAT_DIALOG_DATA);
  private readonly injector = inject(Injector);
  private readonly announcer = inject(LiveAnnouncer);
  /** A send can settle after the dialog closed: then nothing is updated or focused. */
  private destroyed = false;
  protected readonly intro = SIGN_IN_INTRO;
  protected readonly offline = MESSAGES.offline;
  protected readonly errorId = `send-error-${++signInDialogSeq}`;
  protected readonly newTabId = `privacy-new-tab-${signInDialogSeq}`;
  protected readonly ageLine = AGE_LINE;
  protected readonly invalidEmail = INVALID_EMAIL;
  /** H-1327 (13): Email address has been left once, so the no-@ hint may show. */
  protected readonly emailLeft = signal(false);
  private readonly ref = inject<MatDialogRef<SignInDialog, 'google' | 'password'>>(MatDialogRef);
  // ---- SYNC-177…SYNC-180 (v0.37): email + password. ----
  protected readonly pw = PASSWORD_TEXT;
  protected readonly passwordMax = PASSWORD_MAX;
  /** The password layout shows when `password` is an enabled provider (and the service passed its callbacks). */
  protected readonly hasPassword = this.data.providers.some((p) => p.id === 'password') && !!this.data.passwordSignIn;
  protected readonly hasLink = this.data.providers.some((p) => p.id === 'email-link');
  protected readonly hasGoogle = this.data.providers.some((p) => p.id === 'google');
  protected readonly pwErrorId = `pw-error-${signInDialogSeq}`;
  protected readonly hintId = `pw-hint-${signInDialogSeq}`;
  /** SYNC-178: the create form of the same dialog. */
  protected readonly create = signal(false);
  /** Kept only in this dialog while it is open, never stored (SYNC-176 (e)). */
  protected readonly password = signal('');
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  /** SYNC-179 / SYNC-180 (a, d): the line under the form; `emailError` marks the email field instead of the password. */
  protected readonly pwError = signal<string | null>(null);
  protected readonly emailError = signal(false);
  protected readonly resetting = signal(false);
  protected readonly resetStatus = signal<string | null>(null);
  protected readonly canSubmit = computed(
    () =>
      this.data.online() &&
      this.email().includes('@') &&
      (this.create() ? this.password().length >= PASSWORD_MIN : this.password().length > 0) &&
      !this.submitting(),
  );
  protected readonly submitLabel = computed(() =>
    this.submitting() ? (this.create() ? 'Creating…' : 'Signing in…') : this.create() ? 'Create account' : 'Sign in',
  );
  protected readonly passwordDescribedBy = computed(() =>
    this.pwError() && !this.emailError() ? this.pwErrorId : '',
  );
  protected readonly emailErrorMatcher: ErrorStateMatcher = { isErrorState: () => this.pwError() !== null && this.emailError() };
  protected readonly passwordErrorMatcher: ErrorStateMatcher = { isErrorState: () => this.pwError() !== null && !this.emailError() };
  private readonly passwordInput = viewChild<ElementRef<HTMLInputElement>>('passwordInput');
  /**
   * H-106: the field is invalid while the send-failure line shows. MatInput owns `aria-invalid` (its host
   * binding), so the dialog drives MatInput's error state instead of writing the attribute itself: "true"
   * with the failure, Material's "false" on a filled field without one, absent while empty.
   */
  protected readonly sendFailedMatcher: ErrorStateMatcher = { isErrorState: () => this.error() !== null };
  /** SYNC-006 (a): email link is the only provider, so there is no provider button and the form shows at once. */
  protected readonly emailOnly = this.data.providers.length === 1 && this.data.providers[0].id === 'email-link';
  protected readonly showEmail = signal(this.emailOnly);
  protected readonly email = signal('');
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  /** H-140: a Send again succeeded, so the line says "a new sign-in link". Reset by Use a different email. */
  protected readonly resent = signal(false);
  protected readonly sentTail = SENT_TAIL;
  protected readonly spamHint = SPAM_HINT;
  protected readonly error = signal<string | null>(null);
  protected readonly canSend = computed(() => this.data.online() && looksLikeEmail(this.email()) && !this.sending());
  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private readonly matInputs = viewChildren(MatInput);
  private readonly sentLine = viewChild<ElementRef<HTMLElement>>('sentLine');

  constructor() {
    const mq = inject(DOCUMENT).defaultView?.matchMedia?.('(max-width: 40rem)');
    if (mq) {
      this.phone.set(mq.matches);
      const onChange = (e: MediaQueryListEvent) => this.phone.set(e.matches);
      mq.addEventListener?.('change', onChange);
      inject(DestroyRef).onDestroy(() => mq.removeEventListener?.('change', onChange));
    }
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    this.host = host;
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      // SYNC-186 (c): the typed password does not outlive the dialog.
      this.password.set('');
      host.querySelectorAll<HTMLInputElement>('input[type="password"], input[name="password"]').forEach((i) => (i.value = ''));
    });
    afterNextRender(() => this.openingFocus(), { injector: this.injector });
  }

  private readonly host: HTMLElement;
  /** H-1325: true once the user has typed or submitted; the opening focus never runs after that. */
  private acted = false;

  /**
   * The opening focus (SYNC-006 (a), (b)): the Email address field, or the first enabled provider button when the
   * email form is not shown yet. Once only, on the dialog's first render, and never after the user has typed or submitted.
   */
  protected openingFocus(): void {
    if (this.acted || this.destroyed) return;
    this.acted = true;
    const target = this.emailInput()?.nativeElement ?? this.host.querySelector<HTMLElement>('.providers button:not([disabled])');
    if (target) target.focus();
    else this.host.closest<HTMLElement>('.mat-mdc-dialog-container')?.focus();
  }

  /** SYNC-006 (b): reveals the email form (not a toggle) and moves focus into the field once it has rendered. */
  protected reveal(): void {
    this.showEmail.set(true);
    this.focusEmail();
  }

  protected onEmail(e: Event): void {
    this.acted = true;
    this.email.set((e.target as HTMLInputElement).value.trim());
    this.setError(null); // H-106: the failure clears on the first edit
    if (this.hasPassword) {
      this.setPwError(null); // SYNC-179: so does the password form's line
      this.resetStatus.set(null); // H-1327 (12): and Forgot password?'s status, which names the old address
    }
  }

  protected onPassword(e: Event): void {
    this.acted = true;
    this.password.set((e.target as HTMLInputElement).value); // not trimmed: spaces are part of a password
    this.setPwError(null);
  }

  /** SYNC-178: switches between the sign-in and create forms of the same dialog; both fields keep their values. */
  protected setCreate(on: boolean): void {
    this.create.set(on);
    this.linkMode.set(false);
    this.setPwError(null);
    this.setError(null);
    this.resetStatus.set(null);
    this.focusEmail();
  }

  /** SYNC-177 / SYNC-178 / SYNC-179: Sign in or Create account. Success closes the dialog with 'password'. */
  protected async submitPassword(e: Event): Promise<void> {
    e.preventDefault();
    this.acted = true;
    if (!this.canSubmit()) return; // disabledInteractive keeps the button focusable, so guard here too
    const create = this.create();
    this.submitting.set(true);
    this.setPwError(null);
    this.resetStatus.set(null);
    try {
      await this.data.passwordSignIn!(this.email(), this.password(), create);
      if (this.destroyed) return;
      this.ref.close('password');
    } catch (err) {
      if (this.destroyed) return;
      const onEmail = create && ['auth/email-already-in-use', 'auth/invalid-email'].includes(authCode(err));
      this.showPwError(passwordErrorText(err, create), onEmail);
    } finally {
      if (!this.destroyed) this.submitting.set(false);
    }
  }

  /** SYNC-180: Forgot password? sends Firebase's reset email; the same status whether or not an account exists. */
  protected async forgot(): Promise<void> {
    if (this.resetting() || !this.data.online()) return;
    this.setPwError(null);
    this.resetStatus.set(null);
    const address = this.email();
    if (!address.includes('@')) {
      this.showPwError(PASSWORD_TEXT.forgotNeedsEmail, true);
      return;
    }
    this.resetting.set(true);
    try {
      await this.data.sendPasswordReset!(address);
      if (this.destroyed) return;
      this.resetStatus.set(PASSWORD_TEXT.resetSent(address));
    } catch (err) {
      if (this.destroyed) return;
      if (resetLooksSent(err)) this.resetStatus.set(PASSWORD_TEXT.resetSent(address));
      else this.showPwError(PASSWORD_TEXT.resetFailed, true);
    } finally {
      if (!this.destroyed) this.resetting.set(false);
    }
  }

  /** RJ 2026-12-13: true once Email me a sign-in link was pressed: the link is the active way, the password is hidden. */
  protected readonly linkMode = signal(false);
  /** Phones (the same 40rem query as the styles): Sign in comes first in the DOM, as it sits on top. */
  protected readonly phone = signal(false);

  protected onSubmit(e: Event): void {
    if (this.linkMode()) {
      e.preventDefault();
      void this.sendLinkFromPassword();
    } else void this.submitPassword(e);
  }

  /** First press: the email link becomes the active way (the password and Forgot password? hide); then it sends. */
  protected onLinkButton(): void {
    if (this.linkMode()) {
      void this.sendLinkFromPassword();
      return;
    }
    if (this.sending()) return;
    this.linkMode.set(true);
    this.setPwError(null);
    this.resetStatus.set(null);
  }

  /**
   * SYNC-177 (d): Enter in Email address on the email link way sends the link. Handled here, before the browser's
   * implicit submission clicks Sign in (whose click goes back to the password, H-1323).
   */
  protected onEmailEnter(e: Event): void {
    if (!this.linkMode()) return;
    e.preventDefault();
    void this.sendLinkFromPassword();
  }

  /** Sign in while the email link is active goes back to the password instead of submitting. */
  protected onSubmitButton(e: Event): void {
    if (!this.linkMode()) return;
    e.preventDefault();
    this.usePassword();
  }

  /** Sign in while the email link is active: back to the password, focus in it. */
  protected usePassword(): void {
    this.linkMode.set(false);
    this.setError(null);
    afterNextRender(() => this.passwordInput()?.nativeElement.focus(), { injector: this.injector });
  }

  /** SYNC-177 (d): Email me a sign-in link, exactly as Send link: the sent state replaces the form. */
  protected async sendLinkFromPassword(): Promise<void> {
    if (this.data.online() && !this.sending() && !looksLikeEmail(this.email())) {
      this.showPwError(INVALID_EMAIL, true); // H-1420 Shell finding 5, on the email link way of the password form
      return;
    }
    if (!this.canSend()) return;
    this.sending.set(true);
    this.setError(null);
    this.setPwError(null);
    this.resetStatus.set(null);
    try {
      await this.data.sendEmailLink(this.email());
      if (this.destroyed) return;
      this.resent.set(false);
      this.showEmail.set(true);
      this.sent.set(true);
      this.focusSentLine();
    } catch {
      if (this.destroyed) return;
      this.setError(SEND_LINK_FAILED);
      void this.announcer.announce(SEND_LINK_FAILED, 'polite'); // focus stays on the button, which it describes
    } finally {
      if (!this.destroyed) this.sending.set(false);
    }
  }

  private setPwError(message: string | null, onEmail = false): void {
    this.pwError.set(message);
    this.emailError.set(message !== null && onEmail);
    for (const m of this.matInputs()) m.updateErrorState();
  }

  /** As the send failure (H-189): focus the invalid field, or announce once when focus is already there. */
  private showPwError(message: string, onEmail: boolean): void {
    this.setPwError(message, onEmail);
    const input = (onEmail ? this.emailInput() : this.passwordInput())?.nativeElement;
    if (input && input.ownerDocument.activeElement === input) void this.announcer.announce(message, 'polite');
    else afterNextRender(() => input?.focus(), { injector: this.injector });
  }

  protected async send(e: Event): Promise<void> {
    e.preventDefault();
    this.acted = true;
    if (!this.data.online() || this.sending()) return; // disabledInteractive keeps the button focusable, so guard here too
    if (!looksLikeEmail(this.email())) {
      this.showFieldError(INVALID_EMAIL); // H-1420 Shell finding 5
      return;
    }
    this.sending.set(true);
    this.setError(null);
    try {
      await this.data.sendEmailLink(this.email());
      if (this.destroyed) return;
      // SYNC-006: the form is replaced by the sent state. From the form it is always the plain line.
      this.resent.set(false);
      this.sent.set(true);
      this.focusSentLine();
    } catch {
      if (this.destroyed) return; // closed while sending: no view left to mark or focus
      // SYNC-005 v0.10: a failed send is not a failed sign-in. Focus goes to the field, which reads as invalid
      // with the message as its description, so a screen reader announces it once (no role="alert"). After Enter
      // focus is already in the field, so focusing it reads nothing: then it is announced once, politely (H-189).
      this.showFieldError(SEND_LINK_FAILED);
    } finally {
      if (!this.destroyed) this.sending.set(false);
    }
  }

  /**
   * H-140 Send again: a new link to the same address, no cooldown. Both actions are disabled (but stay
   * focusable, disabledInteractive) while it runs, so focus stays on Send again. A failure keeps the sent
   * state and shows the send-failure line under the actions.
   */
  protected async sendAgain(): Promise<void> {
    if (this.sending()) return; // disabledInteractive keeps the button focusable, so guard here too
    this.sending.set(true);
    this.setError(null);
    try {
      await this.data.sendEmailLink(this.email());
      if (this.destroyed) return;
      this.resent.set(true);
    } catch {
      if (this.destroyed) return;
      this.setError(SEND_LINK_FAILED);
    } finally {
      if (!this.destroyed) this.sending.set(false);
    }
  }

  /**
   * H-140 Use a different email: back to the form with the last address in the field and focus in it. The
   * stored address is untouched here: the adapter replaces it only when a new Send link succeeds.
   */
  protected useDifferentEmail(): void {
    if (this.sending()) return;
    this.sent.set(false);
    this.resent.set(false);
    this.setError(null);
    this.password.set(''); // SYNC-177 (d): back to the password form with the address kept, the password cleared
    this.focusEmail();
  }

  private focusSentLine(): void {
    afterNextRender(() => this.sentLine()?.nativeElement.focus(), { injector: this.injector });
  }

  /**
   * The field reads as invalid with the message as its description; focus goes to it, so a screen reader announces it
   * once. When focus is already in the field (Enter), focusing reads nothing, so it is announced politely (H-189).
   */
  private showFieldError(message: string): void {
    this.setError(message);
    const input = this.emailInput()?.nativeElement;
    if (input && input.ownerDocument.activeElement === input) void this.announcer.announce(message, 'polite');
    else this.focusEmail();
  }

  private setError(message: string | null): void {
    this.error.set(message);
    for (const m of this.matInputs()) m.updateErrorState(); // no NgControl, so MatInput only re-reads the matcher when asked
  }

  private focusEmail(): void {
    if (this.destroyed) return;
    afterNextRender(() => this.emailInput()?.nativeElement.focus(), { injector: this.injector });
  }
}

/** SPEC-010 v0.38 SYNC-185 strings, *default, proposed* (Open question 34). */
export const SET_PASSWORD_TEXT = {
  title: 'Set a password',
  intro: (email: string) =>
    `Rift Builder now asks for a password when you sign in. Choose one for ${email}. You can still sign in with an email link too.`,
  saved: 'Password saved.',
  failed: "Couldn't save the password. Check your connection, then try again.",
  recent: (email: string) => `To keep your account safe, we'll email ${email} a link to set your password.`,
  recentSent: (email: string) => `We sent the link to ${email}. Set your password there; you stay signed in here.`,
} as const;

export interface SetPasswordDialogData {
  email: string;
  online: Signal<boolean>;
  /** `updatePassword` (SYNC-185 (a)); rejects with the Firebase error. */
  save: (password: string) => Promise<'ok' | 'needs-recent-sign-in'>;
  /** SYNC-185 (c): the reset email to `email`. */
  sendReset: () => Promise<void>;
}

/** How the required dialog closed: saved, the reset link was sent (Done), or Sign out. */
export type SetPasswordResult = 'saved' | 'link-sent' | 'sign-out';

let setPasswordSeq = 0;

/**
 * SYNC-185 (v0.38): the required Set a password dialog for an account without a password. Opened with `disableClose`,
 * so Escape and the backdrop do nothing; Sign out is the only other way out. The password is kept only in this dialog
 * and passed straight to Firebase Auth (SYNC-186).
 */
@Component({
  selector: 'app-set-password-dialog',
  imports: [DialogShell, MatButton, MatIconButton, MatFormField, MatLabel, MatHint, MatSuffix, MatInput, Icon],
  template: `
    <app-dialog-shell [title]="text.title" [closeButton]="false">
      @if (step() === 'form') {
        <p>{{ text.intro(data.email) }}</p>
        @if (!data.online()) {
          <p class="note" role="status">{{ offline }}</p>
        }
        <form class="pw" novalidate (submit)="save($event)">
          <!-- SYNC-185 / SYNC-186 (f): the account's email as the form's visible, read-only username field, so a password
               manager saves the new password for the right account. Required: Chromium (Playwright's build, 2026-12-13)
               crashed the page when this form had only a new-password field (or a hidden username one). -->
          <mat-form-field class="fixed-email-field" appearance="outline" subscriptSizing="dynamic">
            <mat-label>Email address</mat-label>
            <input matInput class="fixed-email" type="email" name="username" autocomplete="username" [value]="data.email" readonly tabindex="-1" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" hideRequiredMarker>
            <mat-label>New password</mat-label>
            <input
              #passwordInput
              matInput
              [type]="show() ? 'text' : 'password'"
              name="new-password"
              autocomplete="new-password"
              [attr.maxlength]="max"
              required
              [value]="password()"
              [errorStateMatcher]="matcher"
              [aria-describedby]="error() ? errorId : ''"
              (input)="onInput($event)"
            />
            <button
              matIconButton
              matSuffix
              type="button"
              aria-label="Show password"
              [attr.aria-pressed]="show()"
              (click)="show.set(!show())"
            >
              <app-icon [name]="show() ? 'visibility_off' : 'visibility'" />
            </button>
            <mat-hint [id]="hintId">{{ minHint }}</mat-hint>
          </mat-form-field>
          @if (error(); as err) {
            <p class="error" [id]="errorId"><app-icon name="error" />{{ err }}</p>
          }
          <!-- A hidden submit so Enter in the field saves (the visible Save password sits in the actions row). -->
          <button type="submit" hidden aria-hidden="true" tabindex="-1"></button>
        </form>
      } @else {
        <p role="status">{{ step() === 'recent' ? text.recent(data.email) : text.recentSent(data.email) }}</p>
        @if (error(); as err) {
          <p class="error"><app-icon name="error" />{{ err }}</p>
        }
      }
      <ng-container dialogActions>
        @if (step() !== 'sent') {
          <!-- UI Sweep 2026-12-13 P1: signing out needs the network (SYNC-081); offline it is disabled, so the required
               dialog never closes while the sign-out fails. -->
          <button matButton type="button" [disabled]="!data.online()" disabledInteractive (click)="data.online() && ref.close('sign-out')">
            Sign out
          </button>
        }
        @if (step() === 'form') {
          <button matButton="filled" type="button" class="save" [disabled]="!canSave()" disabledInteractive (click)="save($event)">
            {{ busy() ? 'Saving…' : 'Save password' }}
          </button>
        } @else if (step() === 'recent') {
          <button matButton="filled" type="button" [disabled]="busy() || !data.online()" disabledInteractive (click)="sendReset()">
            {{ busy() ? 'Sending…' : 'Email me the link' }}
          </button>
        } @else {
          <button matButton="filled" type="button" (click)="ref.close('link-sent')">Done</button>
        }
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .pw { display: flex; flex-direction: column; gap: var(--space-2); padding-bottom: var(--space-1); }
    /* H-1327 (14): the account's address is fixed text, not a control: muted, off the Tab order (a password manager still reads it). */
    /* Material's input colour comes from this token (a selector on the input loses to it). */
    .fixed-email-field { --mat-form-field-outlined-input-text-color: var(--color-text-muted); }
    .fixed-email { cursor: default; }
    .note { color: var(--color-text-muted); }
    .error {
      display: flex;
      align-items: flex-start;
      gap: var(--space-1);
      margin: var(--space-2) 0 0;
      color: var(--color-danger);
      font-size: var(--font-size-sm);
    }
    .error app-icon { flex: none; }
  `,
})
export class SetPasswordDialog {
  protected readonly data = inject<SetPasswordDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<SetPasswordDialog, SetPasswordResult>>(MatDialogRef);
  private readonly injector = inject(Injector);
  private readonly announcer = inject(LiveAnnouncer);
  private destroyed = false;
  protected readonly text = SET_PASSWORD_TEXT;
  protected readonly offline = MESSAGES.offline;
  protected readonly minHint = PASSWORD_TEXT.minHint;
  protected readonly max = PASSWORD_MAX;
  private readonly seq = ++setPasswordSeq;
  protected readonly hintId = `set-pw-hint-${this.seq}`;
  protected readonly errorId = `set-pw-error-${this.seq}`;
  protected readonly step = signal<'form' | 'recent' | 'sent'>('form');
  protected readonly password = signal('');
  protected readonly show = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly canSave = computed(() => this.data.online() && this.password().length >= PASSWORD_MIN && !this.busy());
  protected readonly matcher: ErrorStateMatcher = { isErrorState: () => this.error() !== null };
  private readonly input = viewChild<ElementRef<HTMLInputElement>>('passwordInput');
  private readonly matInputs = viewChildren(MatInput);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      // SYNC-186 (c): the typed password does not outlive the dialog.
      this.password.set('');
      host.querySelectorAll<HTMLInputElement>('input[name="new-password"]').forEach((i) => (i.value = ''));
    });
    afterNextRender(() => this.input()?.nativeElement.focus(), { injector: this.injector });
  }

  protected onInput(e: Event): void {
    this.password.set((e.target as HTMLInputElement).value);
    this.setError(null);
  }

  protected async save(e: Event): Promise<void> {
    e.preventDefault();
    if (!this.canSave()) return;
    this.busy.set(true);
    this.setError(null);
    try {
      const r = await this.data.save(this.password());
      if (this.destroyed) return;
      if (r === 'ok') {
        this.ref.close('saved');
        return;
      }
      this.password.set('');
      this.step.set('recent'); // SYNC-185 (c)
    } catch (err) {
      if (this.destroyed) return;
      const c = authCode(err);
      const message = c === 'auth/weak-password' || c === 'auth/password-does-not-meet-requirements' ? PASSWORD_TEXT.weak : SET_PASSWORD_TEXT.failed;
      this.setError(message);
      const el = this.input()?.nativeElement;
      if (el && el.ownerDocument.activeElement === el) void this.announcer.announce(message, 'polite');
      else el?.focus();
    } finally {
      if (!this.destroyed) this.busy.set(false);
    }
  }

  protected async sendReset(): Promise<void> {
    if (this.busy() || !this.data.online()) return;
    this.busy.set(true);
    this.setError(null);
    try {
      await this.data.sendReset();
      if (!this.destroyed) this.step.set('sent');
    } catch {
      if (!this.destroyed) this.setError(PASSWORD_TEXT.resetFailed);
    } finally {
      if (!this.destroyed) this.busy.set(false);
    }
  }

  private setError(message: string | null): void {
    this.error.set(message);
    for (const m of this.matInputs()) m.updateErrorState();
  }
}

/** SYNC-006: asked when an email sign-in link is opened on a device with no stored address. */
export const CONFIRM_EMAIL_TEXT = 'Confirm your email.'; // H-1420 S9

let confirmEmailSeq = 0;

/**
 * H-108 (brain/04-UI/Brief H-140 H-125 H-108.md decisions 12-14): the other-device confirm, replacing the
 * browser's native prompt dialog. The sign-in dialog's style, smaller: one Email address field, Cancel and
 * Finish sign-in.
 * Closes with the trimmed address; Cancel, Escape and the backdrop close with undefined, which the service
 * treats as a cancelled sign-in (SYNC-005: no sign-in, no message).
 */
@Component({
  selector: 'app-confirm-email-dialog',
  imports: [DialogShell, MatDialogClose, MatButton, MatFormField, MatLabel, MatInput],
  template: `
    <app-dialog-shell title="Finish signing in">
      <p>{{ text }}</p>
      <!-- novalidate: canFinish() is the only check. Enter submits through the form's default button
           (Finish sign-in, linked by the form attribute), so with no '@' it does nothing. -->
      <form [id]="formId" novalidate (submit)="finish($event)">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" hideRequiredMarker class="field">
          <mat-label>Email address</mat-label>
          <input matInput type="email" autocomplete="email" required (input)="onEmail($event)" />
        </mat-form-field>
      </form>
      <ng-container dialogActions>
        <button matButton type="button" mat-dialog-close>Cancel</button>
        <button matButton="filled" type="submit" [attr.form]="formId" [disabled]="!canFinish()">Finish sign-in</button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .field { width: 100%; }
  `,
})
export class ConfirmEmailDialog {
  private readonly ref = inject(MatDialogRef<ConfirmEmailDialog, string>);
  protected readonly text = CONFIRM_EMAIL_TEXT;
  protected readonly formId = `confirm-email-${++confirmEmailSeq}`;
  protected readonly email = signal('');
  protected readonly canFinish = computed(() => this.email().includes('@'));

  protected onEmail(e: Event): void {
    this.email.set((e.target as HTMLInputElement).value.trim());
  }

  protected finish(e: Event): void {
    e.preventDefault();
    if (this.canFinish()) this.ref.close(this.email());
  }
}

export interface SignOutDialogData {
  /** Pending (and rejected) changes right now (SYNC-084, SYNC-118). */
  pending: () => number;
  /** Live connection state (SYNC-081): the dialog reacts when it drops or returns. */
  online: Signal<boolean>;
  /** Sync now with the dialog open (SYNC-040, SYNC-043). */
  syncNow: () => Promise<void>;
}

export const SIGN_OUT_TEXT = 'Your data stays in your account. Sign in to get it back.'; // H-1420 S10

/** H-1420 S12: the Delete dialog's consequence line (type-to-confirm state only). */
export const DELETE_ACCOUNT_TEXT = "Deletes your account and all its data on every device. This can't be undone.";

/** H-1420 SHELL-C5: the Delete dialog's only line in the sign-in-first state. */
export const DELETE_SIGN_IN_FIRST_TEXT = 'For your safety, sign out and sign in again, then delete within 5 minutes.';

/** H-1420 Shell finding 2: the typed word is accepted in any case, after trim ("Delete", "DELETE", " delete "). */
export function isDeleteConfirmed(typed: string): boolean {
  return typed.trim().toLowerCase() === 'delete';
}

/**
 * SYNC-090 (v0.8): one choice, Sign out, which clears this device (SYNC-091); no Keep a copy. With unsynced
 * changes it first warns, with Sync now (primary), Sign out anyway and Cancel. Offline (SYNC-081) every button
 * that syncs or signs out is disabled and only Cancel works. Closes with `true` to sign out.
 * v0.10 (H-122, brain/04-UI/Brief H-143 H-122.md decisions 11-17): the explanation is always rendered, muted
 * under the warning while it shows; Sync now reads "Syncing…" while it runs, with Sync now and Sign out anyway
 * disabled and Cancel enabled.
 */
@Component({
  selector: 'app-sign-out-dialog',
  imports: [DialogShell, MatDialogClose, MatButton],
  template: `
    <app-dialog-shell title="Sign out?" [stackActions]="!!warning()">
      @if (warning(); as w) {
        <p class="warning" role="alert">{{ w }}</p>
      }
      <!-- H-122: one element, never swapped, so it just becomes the main line when the warning goes away. -->
      <p class="explanation" [class.note]="!!warning()">{{ text }}</p>
      @if (!data.online()) {
        <p class="note" role="status">{{ offline }}</p>
      }
      <ng-container dialogActions>
        <button #cancelButton matButton type="button" mat-dialog-close>Cancel</button>
        @if (warning()) {
          <button matButton="outlined" type="button" [disabled]="disabled()" [mat-dialog-close]="true">Sign out anyway</button>
          <!-- disabledInteractive: it has focus when it disables, so focus must not drop to body (guarded in syncNow). -->
          <button matButton="filled" type="button" class="sync" [disabled]="disabled()" disabledInteractive (click)="syncNow()">
            {{ syncing() ? 'Syncing…' : 'Sync now' }}
          </button>
        } @else {
          <button #signOutButton matButton="filled" type="button" [disabled]="disabled()" [mat-dialog-close]="true">
            Sign out
          </button>
        }
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .note { color: var(--color-text-muted); }
    /* H-122: the warning and the explanation read as one pair. */
    .warning { margin-bottom: var(--space-2); }
    /* The margins would collapse to the explanation's 1em top margin (14px): the pair keeps the 8px gap. */
    .warning + .explanation { margin-top: 0; }
    /* "Syncing…" and "Sync now" fit in one width, so the row doesn't shift (as .send, H-106). */
    .sync { min-width: 7.5rem; }
    /* H-122: three actions don't fit on a phone row, so the shell stacks them (stackActions) while the warning shows;
       the plain two-button state stays a row. */
  `,
})
export class SignOutDialog {
  protected readonly data = inject<SignOutDialogData>(MAT_DIALOG_DATA);
  private readonly injector = inject(Injector);
  /** A sync can settle after the dialog closed (Cancel stays enabled): then nothing is updated or focused. */
  private destroyed = false;
  protected readonly text = SIGN_OUT_TEXT;
  protected readonly offline = MESSAGES.offline;
  private readonly pending = signal(this.data.pending());
  protected readonly syncing = signal(false);
  protected readonly warning = computed(() => unsyncedWarning(this.pending()));
  protected readonly disabled = computed(() => !this.data.online() || this.syncing());
  private readonly signOutButton = viewChild('signOutButton', { read: ElementRef<HTMLButtonElement> });
  private readonly cancelButton = viewChild('cancelButton', { read: ElementRef<HTMLButtonElement> });
  private readonly doc = inject(DOCUMENT);

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  /**
   * Runs a sync with the dialog open, then shows the plain question or the warning with the new count. When
   * nothing is pending any more, Sync now has left the DOM, so focus moves to Sign out (the next step).
   */
  protected async syncNow(): Promise<void> {
    if (this.disabled()) return; // disabledInteractive still sends clicks
    this.syncing.set(true);
    try {
      await this.data.syncNow();
    } catch {
      // The engine reports sync failures itself (status line, notices); the dialog only re-reads the count.
    } finally {
      if (!this.destroyed) {
        this.pending.set(this.data.pending());
        this.syncing.set(false);
        if (this.pending() === 0) afterNextRender(() => this.focusAfterSync(), { injector: this.injector });
      }
    }
  }

  /**
   * The removed Sync now button had focus, so it is on <body> now. Sign out is the next step; when it is natively
   * disabled (offline) Cancel takes focus instead. Focus the user moved meanwhile (e.g. to Cancel) is kept.
   */
  private focusAfterSync(): void {
    if (this.destroyed) return;
    const active = this.doc.activeElement;
    if (active && active !== this.doc.body && active.isConnected) return;
    const signOut = this.signOutButton()?.nativeElement;
    (signOut && !signOut.disabled ? signOut : this.cancelButton()?.nativeElement)?.focus();
  }
}

export interface DeleteAccountDialogData {
  /**
   * SYNC-095 (v0.10, H-143): decided once at open: `needsRecentSignIn() && !canReauthenticate()`. True = the
   * sign-in-first state (no field, no Delete account; Sign out hands off to the SYNC-090 dialog).
   */
  signInFirst: boolean;
}

/** `true` = delete (type-to-confirm state); `'sign-out'` = open the SYNC-090 dialog (sign-in-first state). */
export type DeleteAccountDialogResult = true | 'sign-out';

/** Per-instance id for the step 1 sentence (Sign out's aria-describedby target). */
let deleteDialogSeq = 0;

/**
 * SYNC-095: type `delete` (any case, H-1420) to enable Delete account; no keep-a-copy option (RJ decision 7). Sign-in-first state
 * (v0.10, H-143, brain/04-UI/Brief H-143 H-122.md decisions 1-6): the SYNC-096 step 1 sentence as plain body
 * text, no field, no Delete account, and Cancel + Sign out (filled, not danger). Without data it is the
 * type-to-confirm state.
 */
@Component({
  selector: 'app-delete-account-dialog',
  imports: [DialogShell, MatDialogClose, MatButton, MatFormField, MatLabel, MatInput],
  template: `
    <app-dialog-shell title="Delete your Rift Builder account?">
      @if (signInFirst) {
        <!-- Plain body text, no role or live region: it is there from the start (Brief decisions 3-4). H-1420
             SHELL-C5: the only line in this state (no Delete button, so no consequence line). -->
        <p [id]="stepId">{{ signInFirstText }}</p>
      } @else {
        <p>{{ deleteText }}</p>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>Type delete to confirm</mat-label>
          <!-- H-1420 Shell finding 2: no phone capital or autocorrect; the word is accepted in any case. -->
          <input
            matInput
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            [value]="typed()"
            (input)="onType($event)"
          />
        </mat-form-field>
      }
      <ng-container dialogActions>
        <button matButton type="button" mat-dialog-close>Cancel</button>
        @if (signInFirst) {
          <button matButton="filled" type="button" [attr.aria-describedby]="stepId" [mat-dialog-close]="'sign-out'">
            Sign out
          </button>
        } @else {
          <button matButton="filled" type="button" class="danger" [disabled]="!confirmed()" (click)="confirm()">
            Delete account
          </button>
        }
      </ng-container>
    </app-dialog-shell>
  `,
})
export class DeleteAccountDialog {
  private readonly ref = inject(MatDialogRef<DeleteAccountDialog, DeleteAccountDialogResult>);
  private readonly data = inject<DeleteAccountDialogData | null>(MAT_DIALOG_DATA, { optional: true });
  protected readonly signInFirst = this.data?.signInFirst === true;
  protected readonly signInFirstText = DELETE_SIGN_IN_FIRST_TEXT;
  protected readonly deleteText = DELETE_ACCOUNT_TEXT;
  protected readonly stepId = `delete-step1-${++deleteDialogSeq}`;
  protected readonly typed = signal('');
  protected readonly confirmed = computed(() => isDeleteConfirmed(this.typed()));

  protected onType(e: Event): void {
    this.typed.set((e.target as HTMLInputElement).value);
  }

  protected confirm(): void {
    if (this.confirmed()) this.ref.close(true);
  }
}
