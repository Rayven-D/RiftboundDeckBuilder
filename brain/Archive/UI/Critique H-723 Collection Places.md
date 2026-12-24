---
archived: true
archived_on: 2026-12-24
reason: finished UI brief or review, built
tags: [ui, review]
date: 2026-11-30
board: H-723
spec: SPEC-007
status: done
---
# Critique H-723: Collection places

Post-build review by `ui-engineer` of the uncommitted tree on `loop/board-2026-11-30-1930`, against [[Brief H-707 Collection Folders]]. Looked at with Playwright (Large test set, Firebase blocked) at 1440 and 390, dark and light: Master, Card Inbox, In decks, the card dialog from Card Inbox, and the phone "Show" sheet. Folder dialogs and the folder menu were not opened visually (covered by `collection-places.e2e.ts`). Console shows only the blocked-Firebase request errors.

**Verdict: nothing blocks.** The rail, place header, count line and "Show" sheet read clearly and match Direction A. One small focus-ring issue and a few polish items.

## What works
- Rail: 44px rows, active bar plus tint plus count, icon and text together (not colour alone); helper line and `New folder` sit quietly below. Same list reused in the phone sheet.
- Phone: the location button (`Card Inbox v`) replaces the rail cleanly; the sheet titled "Show" matches the brief.
- Card dialog: "Where your copies are" rows (place, printing, count, Move / Locked) are scannable; deck rows are links with a lock cue plus the word "Locked".
- Deck band on tiles in In decks reads as text plus icon.

## Findings
- **P2: focus ring on first load.** On a direct load of `/collection?in=none` (and `in=decks`) the H2 shows the teal focus box (screenshots inbox-1440-dark, decks-390-dark). Moving focus to the H2 is right after switching places, but on the first page load it looks like a stray box. Fix: move focus only after an in-app place change, not on initial render.
- **P2: lock band in Card Inbox tiles.** Card Inbox tiles show "2 of this card locked in Generated Locked A", which is a deck fact, in a place that is about unplaced copies. The brief puts the deck band in Master and In decks. Consider hiding or shortening it in Card Inbox and folders.
- **P3: Move links in "Where your copies are"** are text links about 20px tall. Give the row an action height of 44px on phone (touch target).
- **P3: filter chips (Type / Set / More)** are 36px tall (existing, not new); `Change set` and `Remove test data` 40px (existing).
- **P3: rail count text** (12,502) is 12px muted; check light-mode contrast stays at or above 4.5:1.

## Departures confirmed
- Folder menu beside the H2 on all sizes: fine.
- Plain dialogs for Move and New folder on phone: fine for now.
- "Excluded from decks" chip outside the Filters badge: fine.
- Select only in Card Inbox and folders: fine.
- Rail slide motion and skeleton rows not built: acceptable.
- Card dialog stays open after Remove from folder: fine, the "Where your copies are" row updates.
