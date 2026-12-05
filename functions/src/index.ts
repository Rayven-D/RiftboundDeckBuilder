import { initializeApp } from 'firebase-admin/app';
import { onCall } from 'firebase-functions/v2/https';
import { pingReply, type PingReply } from '../../shared/ping';
import { REGION } from './config';
import { requireAuth } from './guards';

initializeApp();

/** Pattern for later callables: region constant, auth guard, typed reply from shared/. */
export const ping = onCall({ region: REGION }, (request): PingReply => pingReply(requireAuth(request)));
