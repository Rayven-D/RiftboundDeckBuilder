import { Routes } from '@angular/router';
import { APP_NAME, pageTitle } from './core/page-title';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: APP_NAME, // H-1420 S21: Home's tab (and every unknown path, SYNC-159 (a)) reads "Rift Builder"
    loadComponent: () => import('./pages/home/home-page').then((m) => m.HomePage),
  },
  {
    path: 'collection',
    title: pageTitle('Collection'),
    loadComponent: () => import('./pages/collection/collection-gate').then((m) => m.CollectionGate),
  },
  {
    // SPEC-016 WISH-001, WISH-003: the Wishlist, gated like Collection.
    path: 'wishlist',
    title: pageTitle('Wishlist'),
    loadComponent: () => import('./pages/wishlist/wishlist-gate').then((m) => m.WishlistGate),
  },
  {
    path: 'decks',
    title: pageTitle('Decks'),
    loadComponent: () => import('./pages/decks/decks-page').then((m) => m.DecksPage),
  },
  {
    // SPEC-006 DECK-124: New deck (before `decks/:id`, so "new" is never read as a deck id).
    path: 'decks/new',
    title: pageTitle('New deck'),
    loadComponent: () => import('./pages/deck-editor/deck-editor-page').then((m) => m.DeckEditorPage),
    canDeactivate: [(page: { canLeave(): Promise<boolean> | boolean }) => page.canLeave()],
  },
  {
    // SPEC-006 DECK-110: the deck editor.
    path: 'decks/:id/edit',
    title: pageTitle('Edit cards'),
    loadComponent: () => import('./pages/deck-editor/deck-editor-page').then((m) => m.DeckEditorPage),
    canDeactivate: [(page: { canLeave(): Promise<boolean> | boolean }) => page.canLeave()],
  },
  {
    // SPEC-005 OWN-127 / SPEC-006 DECK-131: version history (Brief H-706 Part C; route default, proposed).
    path: 'decks/:id/history',
    title: pageTitle('Version history'),
    loadComponent: () => import('./pages/deck-history/deck-history-page').then((m) => m.DeckHistoryPage),
  },
  {
    path: 'decks/:id',
    title: pageTitle('Deck detail'),
    loadComponent: () =>
      import('./pages/deck-detail/deck-detail-page').then((m) => m.DeckDetailPage),
  },
  // ---- H-832 friends (SPEC-018 FRND-001, FRND-005): /friends with two tabs, gated like Collection. The friend pages
  // (/friends/:uid/…) are H-860; the Trades tab's content is H-834 (SPEC-019). ----
  {
    path: 'friends',
    pathMatch: 'full',
    title: pageTitle('Friends'),
    data: { friendsTab: 'friends' },
    loadComponent: () => import('./pages/friends/friends-gate').then((m) => m.FriendsGate),
  },
  {
    path: 'friends/trades',
    title: pageTitle('Trades'),
    data: { friendsTab: 'trades' },
    loadComponent: () => import('./pages/friends/friends-gate').then((m) => m.FriendsGate),
  },
  // ---- end H-832 ----
  // ---- H-834 trade screens (SPEC-019 TRADE-005): before `friends/:uid…`, so "trades" is never read as a uid. The
  // pages set their own document title (the friend's username). `new` before `:tradeId`, so "new" is no trade id.
  {
    path: 'friends/trades/new',
    data: { tradeMode: 'new' },
    loadComponent: () => import('./pages/trades/trade-editor').then((m) => m.TradeEditorPage),
    canDeactivate: [(page: { canLeave(): Promise<boolean> | boolean }) => page.canLeave()],
  },
  {
    path: 'friends/trades/:tradeId/counter',
    data: { tradeMode: 'counter' },
    loadComponent: () => import('./pages/trades/trade-editor').then((m) => m.TradeEditorPage),
    canDeactivate: [(page: { canLeave(): Promise<boolean> | boolean }) => page.canLeave()],
  },
  {
    path: 'friends/trades/:tradeId',
    loadComponent: () => import('./pages/trades/trade-detail').then((m) => m.TradeDetailPage),
  },
  // ---- end H-834 ----
  // ---- H-860 friend pages (SPEC-018 FRND-001, FRND-058): a friend's read-only space. The document title is set by the
  // page (the friend's username, never the uid), so these routes carry no `title`.
  { path: 'friends/:uid', pathMatch: 'full', redirectTo: 'friends/:uid/collection' },
  {
    path: 'friends/:uid/collection',
    data: { friendSection: 'collection' },
    loadComponent: () => import('./pages/friend/friend-space').then((m) => m.FriendSpacePage),
  },
  {
    path: 'friends/:uid/decks',
    data: { friendSection: 'decks' },
    loadComponent: () => import('./pages/friend/friend-space').then((m) => m.FriendSpacePage),
  },
  {
    path: 'friends/:uid/decks/:deckId',
    data: { friendSection: 'deck' },
    loadComponent: () => import('./pages/friend/friend-space').then((m) => m.FriendSpacePage),
  },
  {
    path: 'friends/:uid/wishlist',
    data: { friendSection: 'wishlist' },
    loadComponent: () => import('./pages/friend/friend-space').then((m) => m.FriendSpacePage),
  },
  // ---- end H-860 ----
  {
    path: 'tournaments',
    title: pageTitle('Tournaments'),
    loadComponent: () =>
      import('./pages/tournaments/tournaments-page').then((m) => m.TournamentsPage),
  },
  {
    // SPEC-012 LOG-001: public, never gated; loads no Firebase.
    path: 'changelog',
    title: pageTitle("What's new"),
    data: { preload: true }, // H-2160: opens offline once the app has loaded
    loadComponent: () => import('./pages/changelog/changelog-page').then((m) => m.ChangelogPage),
  },
  {
    // SPEC-010 SYNC-104 (a): public, never gated (SYNC-009); static text, loads no Firebase.
    path: 'privacy',
    title: pageTitle('Privacy notice'),
    data: { preload: true }, // H-2160
    loadComponent: () => import('./pages/privacy/privacy-page').then((m) => m.PrivacyPage),
  },
  {
    path: 'styleguide',
    title: pageTitle('Component preview'),
    loadComponent: () => import('./pages/styleguide/styleguide-page').then((m) => m.StyleguidePage),
  },
  // SYNC-159 (a): every unknown path goes to Home, `/import` included (no not-found page, no special rule).
  { path: '**', redirectTo: '' },
];
