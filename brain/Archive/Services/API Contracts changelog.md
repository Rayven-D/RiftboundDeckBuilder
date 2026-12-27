---
tags: [archive, changelog]
archived: true
archived_on: 2026-12-24
reason: older changelog entries
superseded_by: "[[API Contracts]]"
---
# API Contracts changelog

Moved out of [[API Contracts]]. Oldest first.

## Moved 2026-12-24
- v0: created
- v1 (2026-11-23, H-008): first endpoints: `GET /api/health`, `GET /api/sets`, `GET /api/cards`
  (paging), `GET /api/cards/:cardKey`; error shape and codes; `CardWithPrintings` and response
  wrappers over the SPEC-001 v0.2 types; CORS for `http://localhost:4200` in development only.
- v1.1 (2026-11-23, H-055): no endpoint change. Base URL is `/api` in dev and prod (dev via the
  `ng serve` proxy); production `/api/**` returns `404` until ADR-0004 picks an API host.
- v1.2 (2026-11-23, H-059): no endpoint change. Added "Browser-side shared types": the pure deck
  ownership engine in `web/src/app/core/decks/` (SPEC-005 v0.4, SPEC-008 v0.2, and the rune spec withdrawn on 2026-11-24).
- v1.3 (2026-11-23, H-059 review): no endpoint change. Engine notes: SHARE-030 total lock order,
  `canLock(null, …)` caller duty, new `DeckOwnershipInput` per change (H-060), and the
  ownership-unavailable view values pending spec.
- v1.4 (2026-11-23, H-059 review 2): no endpoint change and no shape change. `banStatus` memoizes
  its lookup per `BanListFile` object (OWN-080); rune detection in the view uses the pool's
  catalog; entries rely on DECK-096 validation.
- v1.5 (2026-11-23, H-062; numbered v1.2 on its branch): no endpoint change. New section "Browser stores and sync": the SPEC-010
  store, sync-log and adapter contracts in `web/`, and the additions the build needed.
- v1.6 (2026-11-24, H-058 family merge): no endpoint change. The engine's stored-record types now come
  from `shared/storage/records.ts` (one source; `StoredTags` schema 3); ownership-unavailable values → H-076.
- v1.7 (2026-11-24, H-086): no endpoint change. New section "Collection page": the web catalog load
  over `/api/sets` + `/api/cards`, the ban-data seam (null), the ported CARD-070 order, the Collection
  view model and the IMP-055 exporter.
- v1.8 (2026-11-24, H-098): no endpoint change. Runes are cards: the rune test function and the rune
  flag on `OwnershipCard` and `CardSummary` are removed; `COUNTED_ZONES` includes `runes`;
  `countedEntries(deck)` no longer takes a catalog; `canLock` returns `no-cards` only for a deck with no
  entries ("Lock in needs at least one card").
- v1.9 (2026-11-24, H-127; numbered v1.3 on its branch, then v1.7): no endpoint change. `RemoteStore.deleteAll` reports `removedAny`; sync log
  `deletingRemovedAny`; engine/service `unfinishedDeletion()` and `cancelDeletion()` (SYNC-096).
- v1.10 (2026-11-24, H-081; numbered v1.4 on its branch, then v1.8): no endpoint change. Account-required mode: sync log `sessionLostUid`,
  `uploadingUid` no longer written, the gate (`gateState`, `SignInGate`, `LocalSyncLogStore.peek()`), sign-out
  without a mode, Combine and upload paths removed.
- v1.11 (2026-11-24, H-077; numbered v1.5 on its branch, then v1.9): no endpoint change. `PushChanges.batch` and `PlanOptions.batch` removed (the adapter
  no longer uses `writeBatch`); new pure `planAccountPush(account)`; the first-sign-in flow pushes the account
  write only (SYNC-050).
- v1.12 (2026-11-24, H-078; numbered v1.6 on its branch, then v1.10): no endpoint change. New section "Builds and deploys": per-build `appVersion`
  (SYNC-012) and the preview deploy command `npm run deploy:preview -- <channel> [expires]` (SYNC-007).
- v1.13 (2026-11-24, H-145): no endpoint change. Email link return: `AuthService.sendEmailLink(email, returnTo?)`,
  `safeReturnPath` / `returnTarget`, `EngineDeps.leaveSignInLink` (only on a rejected code), `MESSAGES.signedIn`; the adapter no longer
  edits the URL. Records how the Auth emulator combines a continue URL that already has a query.
- v1.14 (2026-11-24, H-154): no endpoint change. `BrowserStores.clearCollectionData()` for SPEC-007 COLL-074
  (local-only mode): collection, Undo snapshot, tags, printing codes and view state; decks and locks stay.
- v1.36 (2026-11-26, H-148, H-233): no endpoint change and no stored-shape change. SYNC-074: one `info` notice for
  every locked deck a merge left short, `lockedShortfallNotice()` in `sync-engine.ts`. TEST-033: `CardData.loadApiCatalog()`;
  `CollectionImport.prepare` uses it; `CollectionImport.commit` calls `removeTestDecks` on every Replace, and the
  Replace confirmation's IMP-050a warnings leave the test decks out (they go in the same commit).
- v1.37 (2026-11-26, H-665, H-667): SPEC-008 0.6.1 card-name locks: `NameLock`, `StoredDeckLocks` schema 2 with the
  v1 migration, `canLockName`, `lockLosses`, `settleLocks`, `migrateLocksV1`, `ownedForDecksOf`, `storedLockState(locks,
  deck)`, `DeckLockState` without `short` / `cardsShort`, `nameLocked` on `CardAvailability` / `OwnershipCard`;
  removed `lockedShortfalls`, `shortfallWarning`, `shortfallNotice`, `LockedShortfall`, `app-shortfall-warning`,
  `EngineDeps.shortfalls`, `lockedShortfallNotice`; new `app-lock-removal-notice`, `app-name-lock-action`,
  `DeckLocks` per-name methods, `lockDropNotice`. SPEC-010 0.18.1: `state/locks` keyed `<deckId>|<cardKey>` with the
  cloud migration, `MAP_CAPS.locks` / rules cap 6000, `SyncEngine.majorAction()` and `AppStores.majorAction()`
  (SYNC-126). Section "Card-name locks and major-action sync" new.
- v1.38 (2026-11-26, H-668 to H-671): Deck detail title row = name (two-line clamp, expandable) + lock toggle + More;
  no header actions row; `app-deck-missing` gains `copyPlacement: 'heading' | 'end'`; the lock toggle answers a
  missing-cards press with "Can't lock. Missing n cards." and keeps its reason only as visually hidden
  `aria-describedby` text; `app-name-lock-action` answers a not-full press with "Can't lock. Missing n copies.";
  `NOTICE_POSITION` (top, centre) in `shared/sync/notice.ts`, carried by `noticeOptions()` and spread into the four
  calls with their own options.
- v1.35 (2026-11-26, H-194, H-344, SPEC-002 0.5, SPEC-006 0.16 DECK-050…056): no endpoint change and no stored-shape
  change. New section "Deck legality engine": `data/banlist.json` (Standard + `2v2` `unverified` list) and
  `data/formats.json`, `web/src/app/core/legality/` (`evaluateLegality`, rules, data check), `CardData.loadLegalityData()`
  (bundled lazy chunk; `loadBans()` now returns the real list instead of `null`). Shape changes: `BanList.format` is
  `FormatId | string`, `BanList.status` adds `'unverified'`, `FormatDef.notes?`; `ban-status.ts` exports `banListFor`,
  `orderedWaves`, `bannedSet`; `verdictLabel()` in `core/decks`; `PreparedDeck.legalityData`, `DeckReview.legality`
  (`ReviewLegality`), `prepareDeckImport(…, legalityData = null)`, `reviewLegality()`, `localIsoDate()`;
  `RULE_CHECK_WORDS` / `BAN_LINE_TEXT` in `shared/deck-detail/detail-view.ts`.
- v1.34 (2026-11-26, H-195, SPEC-001 0.4.1): no endpoint change and no shape change. Doc pins move from SPEC-001
  v0.2 to 0.4.1 (header, Shared types, browser-side "Read from other specs"); the `0.2+` prefix of `catalogVersion`
  is explained as the snapshot `schemaVersion`. Card types checked against the spec and `services/src/domain/types.ts`:
  no mismatch. `GET /api/cards/:cardKey` now states it is exact-only as built and that the CARD-034 article step is
  missing in `services/` (H-648). The v1 entry below keeps its historical v0.2 pin.
- v1.33 (2026-11-26, H-500, SPEC-006 0.14 DECK-104): no endpoint change and no shape change. `reviewDeck` holds
  `PICK_LEGEND` while a Legend-section line is unresolved; `DECK_REVIEW_WORDS.legendUnresolved` is removed.
- v1.32 (2026-11-26, H-480, SPEC-006 0.13 DECK-100, DECK-101): no endpoint change and no stored-shape change. New
  pure `lineIdentities()` and `carryReviewAnswers()` in `shared/import/deck-import.ts`; `app-deck-review` input
  `initialState` and method `answers()`.
- v1.31 (2026-11-26, H-452, critique H-341 §4): no endpoint change and no stored-shape change. Review-only shape
  additions: `ReviewLine.movedToMain`, `ReviewNote` (`id`, `removable`), `DeckReview.removedLines`,
  `DeckImportLine.code` / `noteKind`; `championExtraToMain(n)` and `championNotPicked` reworded.
- v1.30 (2026-11-26, H-410, SPEC-006 0.12 DECK-027): no endpoint change and no stored-shape change. `reviewDeck`
  keeps one copy in `champion`; extra copies of the same card go to `main` with the `championExtraToMain` reason.
- v1.29 (2026-11-25, H-343, SPEC-001 CARD-034, SPEC-006 DECK-040): no endpoint change and no stored-shape change.
  New `looseKey` and `nameLookup` in `core/cards/name-key.ts`, used by `resolveCollectionImport` and
  `prepareDeckImport`: a name with no exact match retries without a leading "a" / "the" (both ways); a name several
  cards share that way is left out of the collection import and is the new `AMBIGUOUS_NAME` attention code (with the
  cards as `choices`) in Deck Import.
- v1.28 (2026-11-25, H-060 follow-up, RJ H-382): no endpoint change and no stored-shape change. `app-lock-badge`:
  `lock` is optional (default `null`), the badge renders from `label` alone, and two size custom properties; existing
  bindings (`[lock]`, `[label]`, `[showDate]`) work unchanged. `app-deck-tile` shows the lock as `app-lock-badge` (no
  date) next to `app-deck-status-chip`, which it now binds with `filter` only; the chip's inputs are unchanged.
- v1.27 (2026-11-25, H-254, SPEC-005 0.10.2, SPEC-006 0.11.1): no endpoint change and no stored-shape change. New section
  "Deck detail": the pure helpers in `shared/deck-detail/detail-view.ts`, the page's reads, reload triggers and writes
  (rename, duplicate, delete + Undo), and the device setting `deck-view`; the header uses H-060's `app-lock-badge`
  and `app-lock-actions` and re-reads on `DeckLocks.changed`. (v1.26 is H-060's.)
- v1.26 (2026-11-25, H-060, SPEC-005 0.10.2, SPEC-008 0.4.6): no endpoint change and no stored-shape change. New
  section "Decks list and shared lock pieces": `deck-list.ts`, `deck-locks.ts`, `DeckLocks`, `app-deck-tile`,
  `app-deck-status-chip`, `app-lock-badge`, `app-lock-actions` (+ `LockInDialog`), `app-shortfall-warning`;
  `shortfallWarning` ends with " It stays locked."; `ImportConfirmData.shortfalls` replaces `warnings`;
  `DeckStore.newerDecks()`; the lock store's orphan check counts read-only decks; `CardArt.animateChange`.
- v1.25 (2026-11-25, H-311, SPEC-005 0.10.2): no endpoint change and no stored-shape change. `DeckOwnershipView.summary`
  gains `completionFill` and `completionPercent` (OWN-101); `DeckTileSummary` gains `legend`, `completionFill`,
  `completionPercent`, `bans` (`DeckTileBans`), `pilot` and `readOnly` (OWN-100…104); new pure `completionPercent(a, r)`.
- v1.24 (2026-11-25, H-253, SPEC-006 0.11.1): no endpoint change. Unpicked cards under `Champion:` (and extra copies of the
  picked one) go to `main` with a line reason instead of `importRemovedLines` (DECK-034; RJ 2026-11-25); unpicked Legends
  are still left out. New "Deck Import save" section: `deck-import.ts`
  (pure review and draft), `DeckReview` step in the shared dialog, `DeckImport` committer (`stores.decks.create`, "Deck
  saved." / View deck), `NEW_DECK_ID`; `ImportCommitter` is generic and `prepare` gets the text; parser
  `sourceLines()`, `sectionLabelOf()` and bold section labels (IMP-016); `ImportPending` removed.
- v1.23 (2026-11-25, H-155, SPEC-008 0.4.6, SPEC-005 0.10.2): no endpoint change. `canLock` takes `isLocked`
  (`already-locked` first, also with a null pool); `lockedShortfalls` compares per cardKey; `OwnershipFilter` gains
  `'unavailable'`; `CollectionOwnership` `'unavailable'` gains optional `locks`; new `storedLockState`;
  `DeckOwnershipView.lock` keeps a stored lock while ownership is unavailable (SHARE-053, OWN-065).
- v1.22 (2026-11-25, H-158, SPEC-003 0.12): no endpoint change. New "Owned Cards Import commit and Undo" section
  (`collection-commit.ts`, `ImportCommitter`, `CollectionImport`); `snapshotPrevious` keeps an empty snapshot when
  nothing was stored (`EMPTY_SNAPSHOT_AT`); new `clearPrevious()` on the raw and tracked collection stores.
- v1.21 (2026-11-25, H-246, SPEC-010 v0.17.0): no endpoint change. Theme: `ThemeChoice` is `light` | `dark`,
  `parseTheme` returns `null` for anything else, new `effectiveTheme` / `toggledTheme`, `ThemeService.effective` and
  `toggle()` replace `choice` / `set()`, unknown stored values are removed; `ThemeToggle` replaces `ThemeSwitch`. New
  `AccountTab` (phone account tab template). The account menu has no Theme group.
- v1.20 (2026-11-25, H-180, SPEC-010 v0.15.1): no endpoint change. New "Privacy notice" section: the notice text
  file, `PRIVACY_NOTICE_TEXT`, the Markdown subset parser, `/privacy`, its three links, SYNC-101 check 1 (in
  `build.mjs`) and check 2 (`check:privacy-release`, `main` workflow and `firebase.json` predeploy), the release step.
- v1.19 (2026-11-25, H-213, SPEC-010 v0.16.0): no endpoint change. Firestore rules: `validUsername` (SYNC-160)
  checks the allowed set and 1 to 20 code points with RE2 `matches()` when `username` changes (unchanged names
  pass, create still denies it); replaces the v0.15 length-only check. Shared test data `username-cases.ts`; the
  H-183 `size()` probe moved to `lastClientVersion`. Emulator-verified; production `unverified`.
- v1.18 (2026-11-25, H-202, SPEC-012 0.1): no endpoint change. New "Release changelog" section: `ChangelogEntry`,
  `CHANGELOG_DATA`, the pure changelog rules, the `/changelog` page, `check:changelog-release` and the release step.
- v1.17 (2026-11-25, H-207, SPEC-010 v0.15.0): no endpoint change. Username: client 20 NFC code points and the
  SYNC-153 (4) allowed set (no emoji), counter `n / 20`, `USERNAME_MAX` replaces `USERNAME_MAX_GRAPHEMES` /
  `USERNAME_MAX_UNITS`; rules `size()` 1 to 80 (was 2000), checked only when `username` changes.
- v1.16 (2026-11-25, H-176, SPEC-010 v0.14.1): no endpoint change. New "Header account, username, theme, imports
  from their pages" note: `AccountDoc.username?`, `StoredSyncLog.username?`, `RemoteStore.setUsername`,
  `EngineDeps.onAccountCreated`, the rules' create / update split for `username` (`string.size()` counts UTF-16 units
  on the emulator), `device-theme`, the `/import` route and page removed, one-shot `?add=1` / `?import=1`.
- v1.19 (2026-11-25, H-205, SPEC-013 0.1.2): no endpoint change. New "Test data on live" note: the `test-data-<n>`
  marker and reserved deck ids, the pure plans, `loadTestData` / `removeTestData` / `removeTestDecks` over the tracked
  stores, `CardData` serving the generated catalog for a marked collection, `environment.testDataEnabled`.
- v1.15 (2026-11-25, H-172, SPEC-010 v0.12 account-only): no endpoint change. Removed: the `signInEnabled`
  environment flag, `SIGN_IN_ENABLED`, `environment.preview.ts` (preview builds `environment.ts`),
  `SignInGate.offerDeleteLocalData`, `BrowserStores.clearCollectionData()`, `COLLECTION_DATA_KEYS`. Changed:
  `gateState(log, runtime?)` (no mode parameter); `AUTH_PROVIDERS` moved to `core/sync/auth-providers.ts`. New
  "Browser cache" note (SYNC-140…146). Test helper `provideOpenGate()` (`core/sync/testing/open-gate.ts`).
- v1.42 (2026-11-27, H-093): no endpoint change. New "Keyword explanations engine" (SPEC-011 0.2.2):
  `core/cards/keywords.ts`, `KEYWORD_INDEX` and `app-keyword-list`; the card dialog's Keywords section (hidden while
  the glossary is empty).
- v1.41 (2026-11-27, H-682 part 2, H-075, SPEC-010 0.21.0): no endpoint change and no stored-shape change.
  `MESSAGES.reauthNeededAfterData` (SYNC-096 step 3 (b)); `PushPlan.collectionBytes?`, `collectionDocBytes`,
  `firestoreValueBytes`, `COLLECTION_WARN_BYTES`, `collectionSizeWarning`, optional `EngineDeps.warn` (SYNC-123).
- v1.43 (2026-11-29, H-710, SPEC-014 0.4.1, SPEC-007 COLL-111): no endpoint change. New "Card search and filters"
  section (query model, chips, URL keys with `cost` read as Energy, `app-card-search`); Collection's stored view state
  gains `query.filters` (still schemaVersion 2); `nameMatcher` is CARD-038 (adds the `looseKey` tokens).
- v1.44 (2026-11-29, H-711, SPEC-006 0.23.1 section P, SPEC-005 OWN-122…125, SPEC-010 SYNC-018 (a)): no endpoint
  change. New "Deck editor and New deck" section; `UserDeck.cardsEditedAt?`, `FormatId` adds `'2v2'`,
  `DeckTileSummary.edited?`; rules and indexes accept `cardsEditedAt` and `format: '2v2'`.
- v1.45 (2026-11-29, H-712, SPEC-006 section Q DECK-130…144, SPEC-005 OWN-127/128, SPEC-010 SYNC-018 (a)/(b)): no
  endpoint change. New "Deck version history and fork" section; `UserDeck.history?`, `UserDeck.forkedFrom?`; rules and
  indexes accept `history` and `forkedFrom`; measured worst-case deck document 506,395 bytes.
- v1.46 (2026-11-30, H-720, SPEC-002 0.8.1 section E, SPEC-005 OWN-149…151, SPEC-006 DECK-075/117/118): no endpoint
  change. "Deck legality engine": `data/formats.json` schema 3 with the `2v2` format (`setsSameAs: 'standard'`),
  `banlist.json` 2v2 `coveredFrom` and `datesArePlaceholder`; `LegalityFormatId` = `'standard' | '2v2'`;
  `evaluateTeam`, `otherFormatChips`, `chipText`, `OFFERED_FORMATS`; `LegalityResult.notices`; `BanStatus` gains
  `unknown` and nullable `waveName` / `bannedSince`; `RuleCheckContent.title` and `notices`; the per-format UI helpers
  in `format-legality.ts`. Deck detail now evaluates SPEC-002 (it showed "Not fully checked" before).
- v1.48 (2026-11-30, H-722, SPEC-005 0.26, SPEC-006 0.25, SPEC-015 0.2): no endpoint change. "Physical copies
  engine": `Copies.moveHere`, `holdDeleted` / `releaseDeleted`, `FillOutcome.text` / `places`, `fillSources`; new deck
  side (`FillNotices`, `openTwoActionNotice`, `deckCardCopies`, `fillableCopies`, `freeHintText`, `deleteCopiesLine`);
  `freeCopies` reads SPEC-015 places; COPY-053 lock texts.
- v1.47 (2026-11-30, H-721 sync and rules part, SPEC-010 0.24 SYNC-017/018/020/127, SPEC-015 0.2): no endpoint
  change. New "Folders, deck copies and per-deck locks sync" section: `state/folders`, deck `copies` /
  `copiesUpdatedAt`, locks keyed `d|<deckId>`, `EngineDeps.repairAfterPull`, `TrackedFolderStore`,
  `RawDeckLockStore`; rules and indexes for the new fields; `lockDropNotice` removed.
  H-721 engine part: new "Physical copies engine" section (`core/copies/`: places, auto-fill, Undo, removal plan,
  repair, migration, `Copies` service, `repairAfterPull`; `computeDeckPool`); per-name lock control withdrawn.
- v1.49 (2026-12-01, H-727, SPEC-016 0.1.3, SPEC-010 0.24 SYNC-021, SPEC-003 0.19.3 IMP-052/073/075): no endpoint
  change. New "Wishlist engine, store and sync" section: `core/wishlist/` (view, Add cards, stepper, Printing merge,
  Remove and Undo, Add missing, arrivals, merge), `Wishlist` service, the import hook, `state/wishlist` sync, rules and
  index.
- v1.50 (2026-12-05, H-833, SPEC-018 FRND-040…047, SPEC-010 SYNC-171 (d) / SYNC-172, SPEC-007 COLL-118 v0.24, SPEC-015
  COPY-024): no endpoint change. New "Hide from friends and Collection Select mode" section: `shared/sharing.ts`,
  `StoredSharing` and its stores, the `sharing` sync area, `Sharing` service, hide controls and marks, Select mode and
  `Copies.deleteManyFromCollection`.
- v1.51 (2026-12-05, H-860, SPEC-018 FRND-050…070, SPEC-006 DECK-148): new callable `getFriendView` and the "Friend view"
  section: `shared/friend-view.ts` (`FriendView`, `buildFriendView`, `readFriendViewInput`), errors, reads, the
  `FriendViews` session cache, the friend routes and the trade-link query params.
- v1.52 (2026-12-06, H-880 merged into the run branch, SPEC-019 0.1.4): no endpoint change. New "Trades back end" section: the five trade callables,
  their errors and check order, `trades/` and `tradeReceipts/`, `shared/trades.ts` and `shared/trade-plan.ts`, the
  `TradesRemote` port, `SyncService.flushForTrade()`, `TradesService`, the rules, indexes and TTL. Friends: remove friend
  and `deleteSocialData` now close trades (TRADE-130, TRADE-131).
- v1.53 (2026-12-06, H-881, SPEC-019 section H): no endpoint change. New "Trade receipts in the sync" section: the receipts
  pull and its `receipts` cursor (`PullResult.receipts`, `StoredSyncLog.cursors.receipts`), the device-local receipt
  bookkeeping, `shared/trade-rebase.ts` (`rebaseOnReceipt()` and the delta rules), the TRADE-107 unlock and notice.
- v1.54 (2026-12-06, H-834, SPEC-019 0.1.5): no endpoint change. New "Trade screens" section: `TradesRemote.watchTrade`,
  `history`, `getReceipt`; `TradesService.watch / history / receipt`; `TradeNotices`; the trade routes; `shared/trades/trade-screen.ts`.
- v1.55 (2026-12-06, H-865, SPEC-018 FRND-068): no endpoint change. `FriendViews.clear()` runs on sign-out or an account
  switch only, not on the session restoring (null → uid); answers to calls made before a clear are dropped.
- v1.56 (2026-12-06, H-864, SPEC-019 TRADE-011/012, SPEC-014): no endpoint change. Card search host `trade`
  (`HOST_GROUPS.trade`: Domain, Type, Set); the trade pickers use it (`pickSearchItems`, `pickId`, `TradePickerData.catalog`).
- v1.58 (2026-12-08, H-943, SPEC-001 0.5): no endpoint change; **card shapes change** (snapshot `schemaVersion` `'0.3'`). Pins move
  from SPEC-001 0.4.1 to 0.5 (header, examples, Shared types, browser-side "Read from other specs", "Card snapshot in the web app").
  New fields: `PlayableCard.riotName`, `subtitle`, `typeIds`, `superTypeIds`, `effect`; `stats` = `energy`, `might`, `mightBonus`, `cost` and
  `powerPips` (pip strings), `power` (pip count); `CardSet.size`; `Printing.recordTypes`, `orientation`, `newUntil`, `altText`,
  `illustratorIds`, `media`; `Printing.publicCode` is always set; `art.artist` is `null`. `CollectorForm` gains `prefixed` (`R01a`, `T01`);
  `VariantKind` gains `special-alt`, `ultimate`. Report: `unmappedTypes` lists printings, new `publicCodeMismatches`, `setIdMismatches`,
  `championTagUnresolved`, `championTagMismatches`, `variantCounts` (replaces `unknownVariantCount`). Name lookup step 3 (CARD-039) in
  `GET /api/cards/:cardKey` and in the browser `nameLookup` (with `legendAliases`) that collection and deck import use. Ingest:
  `RIOT_MEDIA_BASE_URL`, `--out <dir>` (`npm run ingest:fixture` writes `data/samples/fixture/out/`); the fixture is a live-shape cut.
- v1.59 (2026-12-08, H-949): no endpoint or shape change. The `ng serve` `/api` proxy (`web/proxy.conf.json`, `proxyConfig` in
  `web/angular.json`) is removed: the web app calls no `/api` since ADR-0013; the API stays reachable at `http://localhost:3000/api`.
- v1.69 (2026-12-10, H-1132, SPEC-001 0.6.7): no endpoint change. The default media base is pinned to the payload's `data.version` (`.../riftbound/1.5.21/`), not `latest/`; `source.mediaBaseUrl` and every `art.*Url` use it, `catalogVersion` unchanged. `RIOT_MEDIA_BASE_URL` still wins.
- v1.70 (2026-12-10, H-1168; SPEC-003 0.27 → 0.28.1, SPEC-015 0.6, SPEC-010 0.31, SPEC-019 0.1.15, SPEC-006 0.33): no
  endpoint change. New section "Foil and promo marks": `shared/marks.ts`, `CollectionCard.marks?`, `CloudCard.m?`,
  `PlanCard.m?`, `CardValue.m?`, `TradeDeltas.cards[k].m?`, `PrintingHint.foil?` (and `suffixWord` without `'foil'`),
  `PickLine.mark?`, `lineMark`, `cloneCard`, `cardFromCloud` / `cardToCloud`, `removeCopiesWithMarks`;
  `deleteFromCollection` returns `{ count, marks }` and `undoDelete` / `addCopies` take `marks`. IMP-046 (b), (c): shape
  A's `Foil` `true` adds `-Foil`; shapes B and C write the foil count as its own `-Foil` line.
- v1.71 (2026-12-11, H-1260, SPEC-001 0.6.11): no endpoint change. Card type from `altText` and domains from `colors` first; new `IngestionReport.sourceOverrides`; snapshot shape unchanged, `data/cards.json` re-derived.
- v1.60 (2026-12-09, H-948, SPEC-001 0.6): no endpoint change. Card images: media base `https://map.rgpub.io/public/riftbound/latest/` as a
  committed ingest default, overridable by `RIOT_MEDIA_BASE_URL` (empty = no image URLs); new `Printing.art.illustrationUrl`. Pins move
  from SPEC-001 0.5 to 0.6 (header, Shared types, "Card snapshot in the web app").
- v1.61 (2026-12-09, H-1026, SPEC-011 0.3.1): no endpoint or shape change. `textKeywords` takes a trailing reminder only
  for an ability opener and gives each parenthesis to one term; `KeywordReportRow.wordingCounts` (KW-035 (d)) documented.
- v1.62 (2026-12-09, H-1026, SPEC-011 0.3.2): no endpoint or shape change. `textKeywords` adds the object shape and the
  ` — ` opener without a period; a term that is not first on its line takes no trailing reminder.
- v1.63 (2026-12-09, H-1026, SPEC-011 0.3.3): no endpoint or shape change. `textKeywords`: a parenthesis that holds the
  term itself in brackets is never that term's reminder (direct or trailing), so Mystic Vortex's Reaction is tier 2.
- v1.64 (2026-12-09, H-1027, SPEC-014 0.4.21 SEARCH-036, SPEC-007 0.27 COLL-044): no endpoint change. Card search
  group `tag` ("Your tags") for the Collection and deck-editor hosts; `CardFilters.tag`; `CardSearchInput.tags` and
  `ownedTargets`; URL key `tag`; `tagMode` retired.
- v1.65 (2026-12-09, H-1029, SPEC-007 0.28.1 COLL-126…130): no endpoint or stored-shape change. The Collection tag
  editor's pure edits (`shared/collection/tag-edit.ts`), `CardDialogData.tags` (Collection only), the delete effect on the
  Your tags selections (Collection and the deck editor); header version caught up from 1.63.
- v1.66 (2026-12-09, H-1038, SPEC-011 0.3.5 KW-012a): no endpoint change. `ReminderEntry.objectPhrase?` and the
  per-object-phrase index entries; `TextKeyword.objectPhrase?`; tier 2 for object keywords picks by object phrase. On
  the 2026-12-07 snapshot the index grows from 38 to 86 entries (32 ids, report rows unchanged). H-1039 (SPEC-007
  0.28.2 COLL-128 (c)): `TAG_TEXT.perTargetUnassigned`, the 20-tag limit text for `u:` targets.
- v1.67 (2026-12-09, H-1038 rebuild, SPEC-011 0.3.6 KW-012a narrowed per H-1040): no endpoint or shape change.
  `objectPhrase` now needs the clause-initial lead-in, so grant lines carry none; object keywords on the 2026-12-07
  snapshot are Show Off, Stun and Buff only, and the index has 56 entries (was 86). Against 0.3.4 the only changed row
  text is Gutter Guardian's Show Off (AC 16m); four bare Stun rows keep their text but name Riven, Broken Blade
  (generic phrase `an enemy unit`) instead of Ki Burst as source.
- v1.68 (2026-12-10, H-946, H-1115, H-1116, H-1117; SPEC-001 0.6.6, SPEC-002 0.8.8, SPEC-003 0.23, SPEC-007 COLL-124):
  no endpoint change. `PlayableCard.flavorText: string` (never null), `championTagMismatches` per printing, the live
  `lastUpdated` form and the first-`+` split ("Card snapshot in the web app" → Date; Shared types notes). IMP-064 (e):
  the shared parser's `NUM` also takes prefixed numbers `R01`, `R01a`, `T01` (tried last), and the CSV export writes
  `<n>,<name> <SET> <NUM>` for `collector.form` `prefixed` (`2,Calm Rune RAD R02a`). Legality: LEGAL-019a lookup,
  `resolverFor`, `bannedSet(…, keyOf)`, `LegalityCardView.riotName?`.
- v1.72 (2026-12-11, H-1229): no endpoint change. New section "Camera card scan": reader assets under `/scan-reader/5.1.1/`, the
  scan session key `rift.scan-list.<uid>`, the chime key `device-scan-chime`, `ScanScreenData`, `addMenuItems`, and
  `ImportDialogData.scan`; `clearAll` also clears the scan lists.
- v1.73 (2026-12-11, H-1236, H-1237): no endpoint or shape change. "Camera card scan" now pins SPEC-020 0.2.3 (SCAN-001…101).
- v1.74 (2026-12-12, H-1265 to H-1268): no endpoint change. "Camera card scan" now pins SPEC-020 0.2.9 (SCAN-001…107): late
  camera capabilities and torch results, the chosen camera in `device-scan-camera`, letting the camera go, "Add another",
  and Undo bringing back only its row.
- v1.75 (2026-12-12, H-1271 to H-1273): no endpoint change. "Camera card scan" now pins SPEC-020 0.2.10: when the last card
  has left the box, the guide box watched for any move, a skipped card kept quiet, focus kept over a camera restart.
- v1.76 (2026-12-12, H-1276): no endpoint change. "Camera card scan" now pins SPEC-020 0.2.11: another card locks on 2 sure
  reads in a row while the last card is in view.
- v1.77 (2026-12-13, H-1278 to H-1280): no endpoint or shape change. "Camera card scan" still pins SPEC-020 0.2.11: the row
  of sure reads counts every code read, a card that has left loses its earlier evidence, SCAN-025 skips candidates that may
  not lock; the H-1276 note on the second read is corrected.
- v1.78 (2026-12-13, H-1274, H-1284): no endpoint or shape change. "Camera card scan" now pins SPEC-020 0.2.12: the pill after Skip,
  Undo announced, focus on an error that comes at once, 320 px layout and Back arrow, the sideways hint (see the H-1274 note in the
  section); the Add another button no longer moves when its pill changes words (the cause of the flaky AC 52 double tap).
- v1.79 (2026-12-13, H-1311): no endpoint change. Email + password sign-in: `AuthService.signInWithPassword`, `sendPasswordReset`; `SyncEngine.passwordAuth`, `finishSignIn`, `sendPasswordReset`; dialog data callbacks (SPEC-010 0.37 section Q); v0.38 `hasPassword`, `setPassword`, `onSessionOpened`. `AppDialog` (H-1315): a `disableClose` dialog keeps its Back history entry (Back does not close it) and on phones is a sheet with no handle or drag.
- v1.81 (2026-12-14, H-1507): no endpoint change. The What's new dialog: `users/{uid}.lastSeenRelease` (rules, create, one `update()` per dismissal), `PushChanges.account` fields optional on update, sync log cache, engine and service hooks (see "Release changelog").
- v1.84 (2026-12-14, H-1561): no endpoint or shape change. "Camera card scan" now pins SPEC-020 0.3.0 (SCAN-001…115): the
  camera request `ideal` 2560 x 1440 at `ideal` 15 frames a second (the retry unchanged), the hold after a lock, the
  picture check (`scan-watch.ts`), a lock reached in the pause fired when it ends, burst then rest, the gate once per frame
  (`FramePace`, H-1563: no extra frame wait after the reads); a code read that lost the race is decided on, and the name check
  reads the Otsu copy when the first read does not confirm (H-1563). Then SPEC-020 0.3.1 (H-1564): `CodeRead.bin`,
  `filterOf`, `Filter`; "2 of 3" needs both filters (SCAN-022); `PlanInput.rest` and `otherFilter` (the rest alternates
  filters); `tightPad` 1 (was 0.4).
- v1.85 (2026-12-15, H-1569): no endpoint or shape change. "Camera card scan" now pins SPEC-020 0.4.0 (SCAN-001…132): the card
  strip that stays (`scan-strip.ts`), "Not right?" (`ScanPickerData.mode` `'added'`, `ScanPickerResult`, `swapOne`), the pause
  (`ScanDecider.halt` / `resume`, `ScanLoop.halt`), the 3 s countdown, the name check of a confident lock
  (RJ Q25), `app-count-badge`'s `topLeft`; Scan anyway in place of Add another (SCAN-132, `ScanDecider.scanAnyway`), and the
  picture check on the whole guide box (`boxPicture`, a new `pictureDiff` and `SCAN_TUNING.picture`; `gateOf` is gone). Every
  picker pauses scanning and keeps its card's picture as the reference (RJ Q35, H-1571).
- v1.86 (2026-12-16, H-1600, H-1602): no endpoint or shape change. "Camera card scan" now pins SPEC-020 0.4.1 (SCAN-001…132, 150…157):
  cards scanned as a pile. A held card is read at a light pace (`checkDue`, `checkStarted`, `checkDone`), the codes of the
  last 12 cards count only with their own name (`inPile`, `snapOnTop`), blur alone is not the card leaving, the new
  `JobPlanner` (`next`, `check`, `found`, `reset`, `back`), `detailOf`, `SCAN_TUNING.held`, `namePickerMs`, `readTimeoutMs`; the tracked spot, the tight
  read and `tightPad` are gone.
  H-1604: a card known by code and name whose number has an `a` or `*` print waits (3 s at most) for a code read that
  settles the printing, else it is asked (see "Which print").
- v1.87 (2026-12-16, H-1600, SPEC-020 0.4.1 SCAN-158, SCAN-159): no endpoint or shape change. "Camera card scan": the light scan in the
  countdown and the full scan at its end; `changedTiles` replaces `pictureDiff`; `lookAt` replaces `sharpnessOf` and `boxPicture`;
  a spare reader; `hold`, `firstHit`, `'back'`, `heldFound`, `doubts`, `cardChanged` and `sureRow` are gone. The hold by code alone
  is gone (`held.ownReads` is now `held.codeReads`, `held.ownMs` is gone). The full scan starts `earlyScanMs` 1 s before zero (RJ Q53);
  `cutOut` and `lookArea`: the look and the reads copy their part of the video off the main thread.
- v1.88 (2026-12-17, H-1600, SPEC-020 0.4.2, RJ Q56 to Q58): no endpoint or shape change. "Camera card scan" pins 0.4.2:
  `ScanDecider.lateRead` and the optional `ScanLoopHost.listed` (a late sure read adds its card, SCAN-112 (h)); `heldHz` also
  while every reader is busy (SCAN-114); the name-only question stays 6 s after zero (SCAN-155 (d), as built).
- v1.89 (2026-12-18, H-1600, RJ 2026-12-17 on Battlefields): no endpoint or shape change. `SCAN_TUNING.landscapeCrops.name` is
  larger (*default, proposed*; the spec's tuning table still lists the old numbers).
- v1.90 (2026-12-14, H-1512): new section "TCGplayer prices": the scheduled `syncTcgPrices` function, the `prices/tcgplayer` document (`shared/tcg-prices.ts`), the linking rules and the read-only rules.
- v1.91 (2026-12-14, H-1521): new section "Marks per place": foil and promo marks on every place record, the COPY-109 migration and repair, and trades and sync keeping marks.
- v1.92 (2026-12-14, H-1534): the `prices/tcgplayer` example price is the made-up 2.35 (no live price in examples). H-1513: the browser side of prices (`PriceData`, the `riftPrices.tcgplayer` cache, `shared/prices/*`) and the account's `showPrices` switch (`RemoteStore.setShowPrices`, `StoredSyncLog.showPrices` / `showPricesPending`, the rules change). H-1536 / H-1514 (view model only, no stored shape): Collection mark tiles use entry id `<SPEC-007 id>~f|~p|~fp` (`baseEntryId`, `markOfEntryId`), `CollectionTile.mark`, `MoveItem.mark` / `MoveDialogData.mark`.
- v1.93 (2026-12-15, H-1541): `PriceData` waits 5 minutes after a failed price read; the scan screen's `priceRoom`. H-1542: `RailRow.totalTooltip` (view model). No stored shape or endpoint changed.
- v1.94 (2026-12-15, H-1559, H-1553): no endpoint or document shape change. Mark relabels keep their change times (`BrowserStores.relabel`,
  `StoredSyncLog.relabels`), one shared reader ignores marks that can't be true (`readMarks`, `readCardMarks`, `readPlaceMarks`; the
  functions too), refused changes are tried again (`syncNow({ retryRejected })`, `syncNowPressed()`, `rejectedTooLarge`, `SyncStatus` `refused`),
  and a missing price document is remembered for 1 hour. Pins: SPEC-010 0.44, SPEC-015 0.11, SPEC-019 0.1.24, SPEC-003 0.37, SPEC-021 0.2.5.
- v1.95 (2026-12-15, H-1588, H-1586): no endpoint or shape change. "Camera card scan" now pins SPEC-020 0.5.0: the price chip is the strip's
  third line at the strip's one height; `priceRoom` is the list's only. "TCGplayer prices" says that opening the scan screen reads inside
  the 5-minute wait (`want({ scanScreen: true })`).
- v1.96 (2026-12-18, H-1610): no endpoint or shape change. "Camera card scan" pins SPEC-020 0.6.0 and "TCGplayer prices" SPEC-021
  0.2.6: no price room in the scan list, `priceRoom` and `app-price-attribution`'s `reserve` removed, the row's chip inside the 64 px
  row, new `--price-chip-size` / `--price-chip-pad`. Version labels left over from the prices branch's own numbering corrected.
- v1.97 (2026-12-22, H-1615): no endpoint or document shape change. "Marks per place" says how `acceptTrade` (`take()` in
  `shared/trade-plan.ts`) moves marks when the giver's places carry none (the 0.0.8 shape: over the whole card, unmarked first, then
  f, p, fp) or only some (COPY-109's steps inside the trade only), and that a card the trade writes never holds more marks than copies.
  *Default, proposed*: the specs do not say this yet (H-1616).
- v1.98 (2026-12-22, H-1616): no endpoint or shape change. "Trades with marks not (yet) placed" now cites TRADE-091 (SPEC-019 0.1.25)
  and COPY-109 (SPEC-015 0.12): case (1), the 0.0.8 rule for an unconverted giver, is RJ's decision (2026-12-22, "Confirm"); cases (2)
  and (3) stay *default, proposed*. Marks section pins moved to SPEC-015 0.12 and SPEC-019 0.1.25.
- v1.99 (2026-12-22, H-1620): `syncTcgPrices` runs every day at 21:00 UTC (cron `0 21 * * *`, time zone `UTC`; was `0 21 * * 1`, Mondays), SPEC-021 0.2.7 PRICE-010 (RJ: "let's do daily at 21:00 UTC"). The "not newer" skip, the document shape and the rules are unchanged. H-1623: "Camera card scan" and the browser prices line pin SPEC-020 0.6.1 (RJ's three scan-screen choices, text only, no code change).
- v1.100 (2026-12-23, H-1607): "The last card": no partial-code question over the last card lying unmoved, and a Skip of a question that opened over it keeps it the last card (SPEC-020 0.6.3 SCAN-028 (c) to (e), AC 168; "Camera card scan" moves from SPEC-020 0.6.2 to 0.6.3, which describes this build).
- v1.101 (2026-12-23, H-1577): `applyPickerChoice(list, request, choice, guessAdded = true)` (`scan-list.ts`): for the name check's picker after a lock that found its printing at 99 and added nothing (`guessAdded` false), Skip and another choice take no copy of the guess back; keeping the guess announces the 99 limit (`ADD_LIST_TEXT.atMax`, SPEC-020 0.6.3 SCAN-053, AC 169 and Open question 35 (r6), recorded there as built), not "Added ... Now 99.".
