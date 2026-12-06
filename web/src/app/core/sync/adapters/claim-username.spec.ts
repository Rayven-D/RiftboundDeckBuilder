/**
 * SPEC-010 v0.27 SYNC-168 (H-831): the client side of `claimUsername`. The callable itself is tested on the
 * emulators in functions/test/claim-username.test.ts.
 */
import { FirestoreRemoteStore, claimErrorCode, type ClaimUsername } from './firebase-adapters';
import type { Firestore } from 'firebase/firestore';

describe('SYNC-168 claimUsername on the client', () => {
  it('SYNC-168 (f) already-exists / name-taken is the inline "taken" case', () => {
    expect(claimErrorCode('functions/already-exists', { reason: 'name-taken' })).toBe('name-taken');
    expect(claimErrorCode('functions/already-exists', undefined)).toBe('name-taken');
  });

  it('SYNC-168 (f) every other failure maps to an engine code (shown as the SYNC-155 save failure or offline)', () => {
    expect(claimErrorCode('functions/unavailable', undefined)).toBe('offline');
    expect(claimErrorCode('functions/unauthenticated', undefined)).toBe('unauthenticated');
    expect(claimErrorCode('functions/failed-precondition', { reason: 'no-account' })).toBe('not-found');
    expect(claimErrorCode('functions/invalid-argument', { reason: 'not-allowed' })).toBe('unknown');
    expect(claimErrorCode('functions/deadline-exceeded', undefined)).toBe('unconfirmed');
    expect(claimErrorCode('functions/internal', undefined)).toBe('unknown');
    expect(claimErrorCode(undefined, undefined)).toBe('unknown');
  });

  it('SYNC-168 setUsername is one claimUsername call with the value (no Firestore write from the client)', async () => {
    const calls: string[] = [];
    const claim: ClaimUsername = async (u) => (calls.push(u), 'ok');
    const remote = new FirestoreRemoteStore({} as Firestore, claim);
    expect(await remote.setUsername('uA', 'RJ Smith')).toBe('ok');
    expect(calls).toEqual(['RJ Smith']);
    const taken = new FirestoreRemoteStore({} as Firestore, async () => 'name-taken');
    expect(await taken.setUsername('uA', 'rj smith')).toBe('name-taken');
  });
});
