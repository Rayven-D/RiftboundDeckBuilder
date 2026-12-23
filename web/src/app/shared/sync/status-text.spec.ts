import { OFFLINE_STATUS, statusParts, statusText, unsyncedWarning, withConnection } from './status-text';
import { MESSAGES, clockWarning } from './sync-engine';
import { ReadOnlyAreaError } from './tracked-stores';

describe('statusText (SPEC-010 SYNC-084, SYNC-090)', () => {
  it('SYNC-084 / H-1420 S15 offline with pending changes: one line "Offline. Changes are saved on this device." then the count', () => {
    expect(statusText({ kind: 'offline', pendingCount: 2 })).toBe(
      'Offline. Changes are saved on this device. 2 changes not synced yet', // no comma after a full stop
    );
    expect(statusParts({ kind: 'offline', pendingCount: 0 })).toEqual({ line: OFFLINE_STATUS, sub: null, chip: null });
    expect(OFFLINE_STATUS).toBe('Offline. Changes are saved on this device.');
  });

  it('H-1420 Shell finding 1: offline, "Synced" and "Syncing…" become the Offline status (pending kept); errors and paused keep their text', () => {
    expect(withConnection({ kind: 'synced', at: 5, pendingCount: 0 }, false)).toEqual({ kind: 'offline', pendingCount: 0 });
    expect(withConnection({ kind: 'syncing', pendingCount: 3 }, false)).toEqual({ kind: 'offline', pendingCount: 3 });
    expect(statusText(withConnection({ kind: 'synced', at: 5, pendingCount: 0 }, false))).not.toMatch(/Synced/);
    const err = { kind: 'error', message: MESSAGES.deleteIncomplete, pendingCount: 0 } as const;
    expect(withConnection(err, false)).toBe(err);
    const refused = { kind: 'error', message: "Some data couldn't be synced: folders.", pendingCount: 1, refused: true } as const;
    expect(withConnection(refused, false)).toEqual({ kind: 'offline', pendingCount: 1 }); // SYNC-118: Offline comes first
    const paused = { kind: 'paused', pendingCount: 0 } as const;
    expect(withConnection(paused, false)).toBe(paused);
    const synced = { kind: 'synced', at: 5, pendingCount: 0 } as const;
    expect(withConnection(synced, true)).toBe(synced);
  });

  it('SYNC-063 / SPEC-010 AC 128 / H-1420 S16a / S16b / S16c / S17: the short sync notices', () => {
    expect(MESSAGES.signInFailed).toBe("Sign-in didn't finish.");
    expect(MESSAGES.sessionLost).toBe('Signed out. Sign in to sync.');
    expect(MESSAGES.unreadable).toBe("Some data couldn't be read.");
    expect(MESSAGES.writeFailed).toBe("Couldn't sync. Try again.");
    expect(MESSAGES.accountDeleted).toBe('Account deleted.');
    expect(MESSAGES.halfDeleted).toBe(MESSAGES.accountDeleted);
    expect(MESSAGES.reauthNeeded).toBe('To finish, sign out, sign in again, then Delete account within 5 minutes.');
    expect(clockWarning(12)).toBe('Your clock is 12 minutes off, which can cause sync conflicts.');
    expect(ReadOnlyAreaError.MESSAGE).toBe('Saved by a newer version. Reload.');
  });

  it('SYNC-084 each status has its text', () => {
    expect(statusText({ kind: 'synced', at: 0, pendingCount: 0 }, () => '9:41 AM')).toBe('Synced at 9:41 AM');
    expect(statusText({ kind: 'syncing', pendingCount: 1 })).toBe('Syncing…, 1 change not synced yet');
    expect(statusText({ kind: 'paused', pendingCount: 0 })).toBe(MESSAGES.paused);
    expect(statusText({ kind: 'error', message: MESSAGES.writeFailed, pendingCount: 0 })).toBe(MESSAGES.writeFailed);
  });

  it('SYNC-084 / AC 54 during an unfinished deletion the Error status has no pending count; other errors keep it', () => {
    expect(statusText({ kind: 'error', message: MESSAGES.deleteIncomplete, pendingCount: 3 })).toBe(
      "Some data couldn't be deleted. Try again.",
    );
    expect(statusText({ kind: 'error', message: MESSAGES.writeFailed, pendingCount: 3 })).toBe(
      `${MESSAGES.writeFailed} 3 changes not synced yet`,
    );
  });

  it('SYNC-090 the sign-out warning counts unsynced changes (AC 20)', () => {
    expect(unsyncedWarning(1)).toBe("1 change hasn't synced yet. It'll be lost if you sign out now.");
    expect(unsyncedWarning(3)).toBe("3 changes haven't synced yet. They'll be lost if you sign out now.");
    expect(unsyncedWarning(0)).toBeNull();
  });
});
