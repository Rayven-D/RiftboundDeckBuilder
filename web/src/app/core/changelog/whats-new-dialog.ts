import { Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose, type MatDialogRef } from '@angular/material/dialog';
import { ChangelogEntries } from '../../shared/changelog/changelog-entries';
import type { ChangelogEntry } from '../../shared/changelog/changelog';
import { WHATS_NEW_LEAD } from '../../shared/changelog/whats-new';
import { DialogShell } from '../../shared/dialog/dialog-shell';
import { dialogConfig } from '../../shared/dialog/dialog-sizes';

export interface WhatsNewDialogData {
  readonly entries: readonly ChangelogEntry[];
}

/** SPEC-012 LOG-091: the panel class of the phone layout (styles.scss: `Oh, cool!` pinned at the bottom, full width). */
export const WHATS_NEW_PANEL = 'whats-new-panel';

export const WHATS_NEW_TEXT = {
  title: "What's new",
  lead: WHATS_NEW_LEAD,
  ok: 'Oh, cool!',
  region: "What's new entries",
} as const;

const LEAD_ID = 'whats-new-lead';
/** LOG-092 (a), LOG-095 (H-1980): the lead describes the dialog, followed by the entry's title when there is only one. */
const LONE_ENTRY_TITLE_ID = 'whats-new-entry-title';
const loneEntryTitleId = (data: WhatsNewDialogData): string | null => (data.entries.length === 1 ? LONE_ENTRY_TITLE_ID : null);
const describedBy = (data: WhatsNewDialogData): string => [LEAD_ID, loneEntryTitleId(data)].filter(Boolean).join(' ');

/**
 * SPEC-012 section H (H-1507): the What's new dialog. RJ 2026-12-14: a confirmation dialog whose one button reads
 * `Oh, cool!`, dismissed like any other dialog, the content scrolling, and on phones the button at the very bottom,
 * full width. Under the title, one line in RJ's own words (LOG-086 (a), H-1980). *Default, proposed* (LOG-086,
 * LOG-087, LOG-092): the page's entries as `<h3>`s, no ✕, no link, focus on the button.
 *
 * Built on the shared `DialogShell`, so the content region scrolls between the title and the action bar on desktop and
 * the phone sheet (`AppDialog`) gets the handle, the swipe, Back, Escape and the backdrop like every other dialog.
 */
@Component({
  selector: 'app-whats-new-dialog',
  imports: [DialogShell, ChangelogEntries, MatButton, MatDialogClose],
  template: `
    <app-dialog-shell [title]="text.title">
      <p class="whats-new-lead" [id]="leadId">{{ text.lead }}</p>
      <ol app-changelog-entries class="in-dialog" [entries]="data.entries" [headingLevel]="3" [quietTitleId]="titleId"></ol>
      <ng-container dialogActions>
        <button matButton="filled" type="button" class="whats-new-ok" mat-dialog-close>{{ text.ok }}</button>
      </ng-container>
    </app-dialog-shell>
  `,
  styles: `
    .whats-new-lead {
      margin: 0 0 var(--space-3);
      font-size: var(--font-size-md);
      font-weight: 600;
      line-height: 1.4;
      text-align: start;
      color: var(--color-text);
    }
  `,
})
export class WhatsNewDialog {
  protected readonly data = inject<WhatsNewDialogData>(MAT_DIALOG_DATA);
  protected readonly text = WHATS_NEW_TEXT;
  protected readonly leadId = LEAD_ID;
  protected readonly titleId = loneEntryTitleId(this.data);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    // LOG-092 (d): when the entries overflow, the scroll region is a named tab stop (arrow, Page, Home / End keys
    // scroll it); when they fit it is no stop at all. The region is the shell's `mat-dialog-content`, the element
    // that scrolls (and that the phone sheet's body drag reads). The list is watched too: a feature that opens or closes
    // changes its height, while the region's own box may stay the same at the cap (H-1980).
    afterNextRender(() => {
      const region = host.querySelector<HTMLElement>('.mat-mdc-dialog-content');
      if (!region) return;
      const update = () => {
        const scrolls = region.scrollHeight > region.clientHeight + 1;
        if (scrolls) {
          region.setAttribute('tabindex', '0');
          region.setAttribute('role', 'region');
          region.setAttribute('aria-label', WHATS_NEW_TEXT.region);
        } else {
          region.removeAttribute('tabindex');
          region.removeAttribute('role');
          region.removeAttribute('aria-label');
        }
      };
      update();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(update);
      observer.observe(region);
      const list = region.querySelector('ol.entries');
      if (list) observer.observe(list);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}

/**
 * Opens the dialog (LOG-090 medium on desktop; the phone sheet with `WHATS_NEW_PANEL`). `role="dialog"` (it asks no
 * question), focus on `Oh, cool!`, and focus back to where it was when it closes (LOG-092 (a) to (c)).
 */
export function openWhatsNewDialog(dialog: MatDialog, data: WhatsNewDialogData): MatDialogRef<WhatsNewDialog, unknown> {
  return dialog.open<WhatsNewDialog, WhatsNewDialogData>(
    WhatsNewDialog,
    dialogConfig('medium', {
      data,
      role: 'dialog',
      ariaModal: true, // LOG-092 (a)
      ariaDescribedBy: describedBy(data),
      autoFocus: '.whats-new-ok',
      restoreFocus: true,
      panelClass: WHATS_NEW_PANEL,
    }),
  );
}
