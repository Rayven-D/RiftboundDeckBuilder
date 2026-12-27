/**
 * SPEC-019 TRADE-110a: the sign-in banner's two words, apart from `TRADE_TEXT` (which takes them over) because the banner
 * is in the app shell: importing `trade-screen` there puts all the trade code in the first download (H-1771).
 */
export const TRADE_BANNER_TEXT = {
  viewTrades: 'View trades',
  dismiss: 'Dismiss',
} as const;
