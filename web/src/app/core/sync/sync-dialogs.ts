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
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogClose,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import type { ErrorStateMatcher } from '@angular/material/core';
import type { AuthProviderInfo } from '../../shared/sync/sync-types';
import { MESSAGES } from '../../shared/sync/sync-engine';
import { unsyncedWarning } from '../../shared/sync/status-text';
import { Icon } from '../../shared/icon';
import { DialogShell } from '../../shared/dialog/dialog-shell';

/**
 * SPEC-010 dialogs: sign in (SYNC-003, SYNC-006), sign out (SYNC-090), delete account (SYNC-095). There is
 * no Combine dialog (SYNC-049, v0.8). Small Angular Material dialogs in the style of the import dialog.
 */

export interface SignInDialogData {
  online: boolean;
  /** SYNC-006: enabled providers, in button order (build config `authProviders`). */
  providers: AuthProviderInfo[];
  sendEmailLink: (email: string) => Promise<void>;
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
    Icon,
  ],
  template: `
    <app-dialog-shell title="Sign in">
      @if (!sent()) {
        <!-- H-1420 SHELL-C1: the intro hides once the link is sent (the sent line is the focus). -->
        <p>{{ intro }}</p>
      }
      @if (!data.online) {
        <p class="note" role="status">{{ offline }}</p>
      }
      @if (!emailOnly) {
        <div class="providers">
          @for (p of data.providers; track p.id) {
            @if (p.id === 'google') {
              <button matButton="outlined" type="button" [disabled]="!data.online" [mat-dialog-close]="'google'">
                {{ p.label }}
              </button>
            } @else {
              <button matButton="outlined" type="button" [disabled]="!data.online" (click)="reveal()">
                {{ p.label }}
              </button>
            }
          }
        </div>
      }
      @if (showEmail()) {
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
    /* H-124: phones get a full-width field with a full-width Send link below it. */
    @media (max-width: 40rem) {
      .email { flex-direction: column; align-items: stretch; gap: var(--space-3); }
      .email mat-form-field { flex: none; }
      .error { margin: 0; }
      /* H-140: two labels plus the gap don't fit in 280px; stacked, the 48px touch targets give the spacing. */
      .sent-actions { flex-direction: column; align-items: flex-start; gap: 0; }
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
  protected readonly canSend = computed(() => this.data.online && looksLikeEmail(this.email()) && !this.sending());
  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('emailInput');
  private readonly matInput = viewChild(MatInput);
  private readonly sentLine = viewChild<ElementRef<HTMLElement>>('sentLine');

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  /** SYNC-006 (b): reveals the email form (not a toggle) and moves focus into the field once it has rendered. */
  protected reveal(): void {
    this.showEmail.set(true);
    this.focusEmail();
  }

  protected onEmail(e: Event): void {
    this.email.set((e.target as HTMLInputElement).value.trim());
    this.setError(null); // H-106: the failure clears on the first edit
  }

  protected async send(e: Event): Promise<void> {
    e.preventDefault();
    if (!this.data.online || this.sending()) return; // disabledInteractive keeps the button focusable, so guard here too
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
    this.matInput()?.updateErrorState(); // no NgControl, so MatInput only re-reads the matcher when asked
  }

  private focusEmail(): void {
    if (this.destroyed) return;
    afterNextRender(() => this.emailInput()?.nativeElement.focus(), { injector: this.injector });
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
