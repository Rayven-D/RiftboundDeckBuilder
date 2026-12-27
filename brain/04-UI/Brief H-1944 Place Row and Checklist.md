---
title: Brief H-1944 - Place row on phones, and two Set checklist details (H-1846)
status: "ready; every choice is *default, proposed* (RJ has not commented on any of it)"
board: H-1944, H-1846 (3)
source: "[[My Collection]] COLL-121; [[Card Search and Filters]] SEARCH-076, SEARCH-078; [[Brief H-1101 Set Checklist]]; the pictures and measurements of board runs 9 and 10; code read, not run"
date: 2026-12-25
tags: [ui, brief, mobile, collection]
---

# Brief H-1944: place row on phones, and two Set checklist details

> **Summary.** All *default, proposed*.
> - **Place row:** the tools stay beside the place name while the name has room. They go on their own row under it when the longest word would break, or when less than 140 px is left for a longer name (at normal text).
> - **Result at normal text:** Master collection changes at 320 only. "Generated Binder" gets the row of its own at 360, and at 390 only when "Generated" does not fit whole.
> - **Friend page:** no change. Its switcher has no tools beside it.
> - **Show list / Hide list:** stays where it is. No.
> - **Your list:** the number stays semi-bold, the card name becomes regular. Yes.

## 1. Place row (H-1944)

| Width | Master collection (3 tools, 152 px) | Generated Binder (4 tools, 196 px) |
|---|---|---|
| 320 | **Changes:** tools under the name | As today: tools under the name |
| 360 | As today: beside, two lines | **Changes:** tools under the name |
| 390 | As today: beside, two lines | **Changes:** never "Generate / d". Beside as "Generated / Binder" if the word fits, else under |

**Why.** The place name is the page's heading, so it must read. The cost is 52 px before the first card, paid only where the name fails today. Master, the default view, keeps its height from 360 up, so the 240 px target for the first tile at 375 x 812 still holds.

**Why not the longest word alone.** At 360 a folder has 62 px for words. "Trade with Sam" would pass a longest-word test and still be cut to "Trade / with…". The 140 px floor catches that.

**Accepted.** The row can change height when the user switches place; that follows their own tap. A long folder name (up to 40 characters) of short words can still end in "…" on its second line at 390. The two-line limit stays.

### Values for the builder (`collection-page.scss`)
```scss
.place-switcher {
  flex: 1 1 calc(10em - 60px);      // was 10em - 110px: 140px at normal text, 340px at 200 %
  min-width: min-content;           // was 0: never narrower than the longest word
  max-width: max-content;           // as today: a short name never asks for more than it needs
}
.place-switcher-name {
  overflow-wrap: break-word;        // was anywhere, which makes min-content one letter
  max-width: calc(100cqi - 56px);   // one 40-letter word still breaks inside the row
}
@container (max-width: 10rem) {     // the existing block that hides the icon
  .place-switcher-name { max-width: calc(100cqi - 28px); }
}
```
- 56 px is the icon, chevron, gaps and padding (60) less the 4 px the button is pulled left. Without the icon it is 28.
- Place the 28 px rule after the 56 px one, or it loses. `100cqi` is `.page-title-row`, already a container.
- The tools keep their right alignment, size, order and 8 px row gap. Update the comment on `.place-switcher` that explains 90 px.
- **200 % text (H-1842):** the tools still go under every place name at 320, 360 and 390, and "collection" still fits whole at 320.
- **Friend page (`friend-sections.scss`):** leave it. The button is alone in its heading and has the full width.
- **Spec and tests:** COLL-121 needs this rule in place of "at 320 px a folder's four icon buttons". The H-1842 test in `button-wrap-h1842.e2e.ts` expects Master at 320 and the folder at 360 and 390 beside the tools; it changes with the rule.

## 2. Show list stays put (H-1846, a): no
- The footer lines up by button shapes: the left button's shape starts on the cards' left edge, the filled button ends on their right edge. Only the resting text looks 12 px in.
- Pulled out, the hover and focus shape would start 4 px from the sheet's edge on a phone, and Back in the same footer's fill step would no longer match.
- The 12 px pull in the sign-in dialogs is a different case: those buttons sit under paragraphs.

## 3. Your list: regular name (H-1846, b): yes
- **Number:** unchanged, `--font-size-sm`, weight 600, `--color-text`. It looks the same in the set and in Your list, and it says which printing this is.
- **Name:** weight **400**, `--color-text`, `--font-size-xs`. Not muted: muted is for "Own 4", and the name must stay easy to read.
- In `card-count-tile.ts`, after the `.name` rule: `.number + .name { font-weight: 400; }`. "I own this deck" has no number, so its name stays 600.

## 4. Checks
1. Normal text at 320, 360 and 390, Master and "Generated Binder": as in the table. No word broken, no "…", no sideways scroll. The test browser's scrollbar takes 10 px, so also look at 330, 370 and 400: those are the real phones' rows.
2. Folders at 320, 360 and 390: "Rares" (beside at 360 and 390), "Trade with Sam" (under at 360), one 40-letter word (breaks inside the row), 40 characters of short words (two lines at most).
3. 375 x 812, Master: tools beside, first tile top at most 240 px without the test banner.
4. 200 % text at 320, 360 and 390: the same pictures as before for Master and "Generated Binder".
5. Loading Master at 320: note how far the content moves when the tools arrive. More than the 52 px is a fault.
6. Your list at 390 and 1440, both themes: number 600, name 400. "I own this deck": names still 600. Footer unchanged.
