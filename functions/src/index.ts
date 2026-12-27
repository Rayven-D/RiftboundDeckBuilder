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

// ---- H-832 friends (SPEC-018 FRND-010…027, FRND-090; SPEC-010 SYNC-173) ----
// The only writers of friendRequests/ and users/{uid}/friends/; deleteSocialData is account deletion step 2b.
export {
  acceptFriendRequest,
  cancelFriendRequest,
  declineFriendRequest,
  deleteSocialData,
  removeFriend,
  sendFriendRequest,
} from './friends';
// ---- end H-832 ----

// ---- H-860 friend view (SPEC-018 FRND-060…066) ----
// getFriendView: the only way a friend's data reaches a viewer, stripped of hidden items on the server.
export { getFriendView } from './friend-view';
// ---- end H-860 ----

// ---- H-880 trades (SPEC-019 TRADE-060…068, TRADE-090…099) ----
// The only writers of trades/ and users/{uid}/tradeReceipts/ (besides the TRADE-130 / TRADE-131 hooks in friends.ts).
export { acceptTrade, cancelTrade, counterTrade, declineTrade, proposeTrade } from './trades';
// ---- end H-880 ----

// ---- H-1512 TCGplayer prices (SPEC-021 PRICE-010…025, PRICE-110) ----
// syncTcgPrices: daily TCGCSV pull (21:00 UTC), the only writer of prices/tcgplayer and,
// since H-1763 (SPEC-021 PRICE-140), of the stand-in list prices/standins, both in one atomic write.
export { syncTcgPrices } from './price-sync';
// ---- end H-1512 ----
