import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Component, ElementRef, Signal, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import type { ErrorStateMatcher } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { Icon } from '../../shared/icon';
import { USERNAME_MAX, checkUsername, usernameErrorText, usernameLength } from '../../shared/account/username';
import { FRIENDS_TEXT, sendErrorText, type FriendCallResult } from '../../shared/friends/friends';
import { MESSAGES } from '../../shared/sync/sync-engine';

export interface AddFriendDialogData {
  online: Signal<boolean>;
  /** One `sendFriendRequest` call (FRND-010); shows the success notice itself. Gets the normalized, valid name. */
  send: (username: string) => Promise<FriendCallResult>;
}

let addFriendSeq = 0;

/**
 * SPEC-018 FRND-005 (a), FRND-010, FRND-011 (H-832; layout Brief H-830 §4.3): the Add friend dialog, small, a bottom
 * sheet on phones. The field "Username" and Cancel · Send request (Enter sends). The SYNC-153 check runs first, so an
 * impossible name never reaches the server. A refusal shows under the field (`aria-invalid`, `aria-describedby`);
 * the dialog stays open and the field keeps the text. Offline: Send request is `aria-disabled` with "You're offline."
 * Closes with `true` after a request was sent or a crossed request made you friends (FRND-012).
 */
@Component({
  selector: 'app-add-friend-dialog',
  imports: [DialogShell, MatDialogClose, MatButton, MatFormField, MatLabel, MatInput, Icon],
  template: `
    <app-dialog-shell [title]="text.addFriend" [form]="true" (submitted)="submit()">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="field">
        <mat-label>{{ text.usernameField }}</mat-label>
        <input
          #field
          matInput
          type="text"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          enterkeyhint="send"
          [value]="value()"
          [errorStateMatcher]="errorMatcher"
          [aria-describedby]="describedBy()"
          (input)="onInput($event)"
        />
      </mat-form-field>
      <p class="counter" [class.over]="over()" [id]="counterId">
        @if (over()) {
          <app-icon name="error" />
        }{{ count() }} / {{ max }}
      </p>
      @if (error(); as err) {
        <p class="error" [id]="errorId"><app-icon name="error" />{{ err }}</p>
      }
      @if (!data.online()) {
        <p class="note" role="status" [id]="offlineId">{{ offline }}</p>
      }
      <ng-container dialogActions>
        <button matButton type="button" [mat-dialog-close]="false">{{ text.cancel }}</button>
        <button
          matButton="filled"
          type="submit"
          [disabled]="!data.online() || sending()"
          disabledInteractive
          [attr.aria-describedby]="!data.online() ? offlineId : null"
        >
          {{ text.sendRequest }}
        </button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    /* H-1888: the buttons are 44 px on touch, as on the page (the dialog is outside the page's host). */
    @media (pointer: coarse) {
      :host {
        --mat-button-filled-container-height: 44px;
        --mat-button-text-container-height: 44px;
      }
    }
    .field { width: 100%; }
    .counter {
      margin: var(--space-1) 0 0;
      padding-inline: 16px;
      text-align: end;
      color: var(--color-text-muted);
      font-size: var(--font-size-xs);
    }
    .counter.over {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: var(--space-1);
      color: var(--color-danger);
    }
    .error {
      display: flex;
      align-items: flex-start;
      gap: var(--space-1);
      margin: var(--space-2) 0 0;
      color: var(--color-danger);
      font-size: var(--font-size-sm);
    }
    .error app-icon { flex: none; margin-top: 0.15em; }
    .note { margin: var(--space-3) 0 0; color: var(--color-text-muted); }
  `,
})
export class AddFriendDialog {
  protected readonly data = inject<AddFriendDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<AddFriendDialog, boolean>>(MatDialogRef);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly matInput = viewChild.required(MatInput);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly seq = ++addFriendSeq;
  protected readonly errorId = `add-friend-error-${this.seq}`;
  protected readonly counterId = `add-friend-count-${this.seq}`;
  protected readonly offlineId = `add-friend-offline-${this.seq}`;
  protected readonly text = FRIENDS_TEXT;
  protected readonly offline = MESSAGES.offline;
  protected readonly max = USERNAME_MAX;

  protected readonly value = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly sending = signal(false);
  protected readonly count = computed(() => usernameLength(this.value()));
  protected readonly over = computed(() => this.count() > this.max);
  protected readonly describedBy = computed(() => (this.error() ? `${this.errorId} ${this.counterId}` : this.counterId));
  protected readonly errorMatcher: ErrorStateMatcher = { isErrorState: () => this.error() !== null };

  constructor() {
    afterNextRender(() => this.field().nativeElement.focus());
  }

  protected onInput(e: Event): void {
    this.value.set((e.target as HTMLInputElement).value);
    this.setError(null);
  }

  /** FRND-010: check, send, close on success; FRND-011: a refusal stays in the dialog with the text kept. */
  protected async submit(): Promise<void> {
    if (!this.data.online() || this.sending()) return; // disabledInteractive still sends the press
    const typed = this.value();
    const check = checkUsername(typed);
    if (!check.ok) return this.fail(usernameErrorText(check.error));
    this.sending.set(true);
    const r = await this.data.send(check.value).catch(() => ({ ok: false as const, code: 'unknown' }));
    this.sending.set(false);
    if (r.ok) return this.ref.close(true);
    this.fail(sendErrorText(r, check.value));
  }

  private fail(message: string): void {
    this.setError(message);
    const input = this.field().nativeElement;
    if (input.ownerDocument.activeElement === input) void this.announcer.announce(message, 'polite');
    else input.focus();
  }

  private setError(message: string | null): void {
    if (this.error() === message) return;
    this.error.set(message);
    this.matInput().updateErrorState();
  }
}
