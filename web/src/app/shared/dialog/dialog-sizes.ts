import type { MatDialogConfig } from '@angular/material/dialog';
import { DIALOG_MOTION } from '../motion';

/**
 * RJ 2026-12-01 ("centralize common components like dialogs, so stylings can be consistent"): the standard widths of a
 * plain dialog, in place of ad-hoc widths at each open site. *Default, proposed* (builder, from the widths most dialogs
 * already used):
 * - `small` 28rem: confirmations and one-field forms.
 * - `medium` 32rem: forms with a few fields, short information (Rename, Rule check, Account Information, sign in).
 * - `large` 40rem: pasted text (the import dialogs).
 * - `wide` 52rem: charts and tables (Deck stats).
 *
 * On phones `AppDialog` turns a plain dialog into a full-width bottom sheet, so these apply from 40rem up.
 */
export const DIALOG_WIDTH = {
  small: '28rem',
  medium: '32rem',
  large: '40rem',
  wide: '52rem',
} as const;

export type DialogSize = keyof typeof DIALOG_WIDTH;

/** The gap a dialog keeps from the window edges below its width. */
export const DIALOG_MAX_WIDTH = 'calc(100vw - 2rem)';

/**
 * A plain dialog's config: the dialog motion, the size's width, and focus on the first control (Material's default
 * would focus the whole dialog). `config` adds or overrides anything else (data, autoFocus, role…); the width always
 * comes from the size.
 */
export function dialogConfig<D = unknown>(size: DialogSize, config: MatDialogConfig<D> = {}): MatDialogConfig<D> {
  return {
    ...DIALOG_MOTION,
    autoFocus: 'first-tabbable',
    ...config,
    width: DIALOG_WIDTH[size],
    maxWidth: DIALOG_MAX_WIDTH,
  };
}
