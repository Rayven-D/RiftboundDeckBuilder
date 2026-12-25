import type { MatDialogRef } from '@angular/material/dialog';
import { takeUntil } from 'rxjs';

/** Closes `ref`, with no answer, as soon as the dialog `under` it starts to close or is taken away (SPEC-020 SCAN-004, SCAN-172 (d)). */
export function closeWith<T, R>(ref: MatDialogRef<T, R>, under: Pick<MatDialogRef<unknown, unknown>, 'beforeClosed'>): MatDialogRef<T, R> {
  under
    .beforeClosed()
    .pipe(takeUntil(ref.afterClosed()))
    .subscribe(() => ref.close());
  return ref;
}
