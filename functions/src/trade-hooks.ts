// SPEC-018 FRND-022, FRND-090, FRND-092 (H-832): removing a friend and deleting an account cancel open trades.
// Trades (`trades/{tradeId}`, SPEC-019) are built by H-834, which fills these two hooks in with SPEC-019's meaning of
// "cancelled". Until then there are no trades, so there is nothing to cancel.

/** FRND-022 / FRND-092: cancels every open trade between `a` and `b`. Called after both edges are deleted. */
export async function cancelOpenTradesBetween(a: string, b: string): Promise<void> {
  void a;
  void b;
}

/** FRND-090 / SYNC-173: cancels every open trade of `uid` (account deletion). */
export async function cancelOpenTradesOf(uid: string): Promise<void> {
  void uid;
}
