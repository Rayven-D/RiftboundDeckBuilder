import { initializeApp } from 'firebase-admin/app';
import { onCall } from 'firebase-functions/v2/https';
import { pingReply, type PingReply } from '../../shared/ping';
import { REGION } from './config';
import { requireAuth } from './guards';

initializeApp();

/** Pattern for later callables: region constant, auth guard, typed reply from shared/. */
export const ping = onCall({ region: REGION }, (request): PingReply => pingReply(requireAuth(request)));

// ---- H-831 unique usernames (SPEC-010 SYNC-167, SYNC-168) ----
// claimUsername: the only writer of usernames/{key} and users/{uid}.username (besides the migration script).
export { claimUsername } from './usernames';
// ---- end H-831 ----
