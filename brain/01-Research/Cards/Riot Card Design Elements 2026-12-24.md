---
tags: [research]
area: cards
status: partial  # card observations and policy wording checked; whether Riot would allow its icons is unanswered
as_of: 2026-12-24
sources:
  - url: https://developer.riotgames.com/policies/riftbound
    tier: official
  - url: https://developer.riotgames.com/docs/riftbound
    tier: official
  - url: https://developer.riotgames.com/policies/general
    tier: official  # last updated 2025-05-29
  - url: https://www.riotgames.com/en/legal
    tier: official  # Legal Jibber Jabber, last updated Aug 2018
  - url: https://www.riotgames.com/en/press
    tier: official
  - url: https://playriftbound.com/en-us/card-gallery/
    tier: official
  - url: https://assetcdn.rgpub.io/public/live/riot-shared/player-experiences/riot-glyphs/rb/latest/
    tier: live-observation  # Riot's own host; plain GETs of single files; not named in any Riot developer document
  - url: https://map.rgpub.io/public/riftbound/1.5.23/
    tier: live-observation  # about 115 card images fetched; colours sampled and checked by script, part by eye
  - url: https://wiki.leagueoflegends.com/en-us/Category:RB_icons
    tier: community-db  # League of Legends Wiki; file pages for 17 icons read 2026-12-24
  - url: https://piltoverarchive.com/cards
    tier: community-db
---
# Riot Card Design Elements 2026-12-24

## Summary
RJ asked for card-style keyword tags, the real rune icons and card type icons. **Keyword tags
can be done now in our own style. RJ wants Riot's real icons for everything else; the policy doesn't settle whether we may
use them. RJ chose exact SVG copies and decided to release them once tested, without Riot's answer (2026-12-24).** Riot does host clean icon files, but
its Riftbound policy allows only assets "provided by the Riot API", and the API has no icons. Card images we may show
don't settle whether parts of them may be cut out: the policy doesn't say. No Riot page read forbids or permits
slanted, coloured tags; making them in our own colours and font is the lowest-risk reading, not a confirmed permission.
On the cards, keyword tags come in **four** colours, not only green.

## RJ's words
2026-12-24, relayed by the orchestrator, verbatim: "Let's research on how to get or emulate riot designs, like how
keywords are in that parallelogram green on cards, or have icons for the runes that are actually the icons for the runes
instead of the colors. The card type (unit, spell, etc) also have icons we should use in our filtering. We should be able
to do that right? Since we're just getting it from riot pictures itself"

RJ's answer the same day, relayed, verbatim: "We can create our own replica of the card icons. I also like the coloring
for the keywords too". Read by the orchestrator as: keyword tags in four colours with a small hand-kept list, and type
icons in our own drawings. On the rune icons RJ then said, verbatim:
"Draw our own rune icons too". This replaces "Color swatches only" (RJ 2026-12-09, H-965).
"Replica" here means our own shapes in a similar spirit, never traced, cropped or exact.

After seeing the sample, RJ, relayed, verbatim: "No I want the same icon riot is using on the cards for everything". **So our
own icons are on hold as a fallback.** The keyword tags stay approved. On how to get them, RJ, relayed, verbatim: "Crop them
from the card pictures. Show me how it would look like and maybe we can create exact copy svgs from it". After the crop
page, RJ, relayed, verbatim: "Riot is incredibly supportive of the community. Why don't we create perfect 1:1 copies of
each icon into an svg icon for our website", then "Make them, but don't release them yet". So at the time: exact SVG
copies, kept local until Riot says yes. **Replaced by RJ's release decision below;** asking Riot is now optional.

Then, relayed, verbatim: "Actually you should be able to find the svgs here https://wiki.leagueoflegends.com/en-us/Category:RB_icons".
On tokens: "Tokens just use whatever it's main line card is (token unit uses unit icon, token gear uses gear icon)".
On card text: "Also, there's the tap icon as well. If a card has tap or keywords or any icon in its description replace it with our
icons here. I know some runes are repsented as [C] there should be others too".
Asked which runes the filters and card details should use: "The simple ones" (the wiki's drawings).
On the tags: "and make sure the texts on the keywords are white, even in dark mode. they should still be readable".
On the new shades: "Always just use white text for the keywords. Use the same color for light and dark mode. None of the colors for these icons should change". **So card text uses the
round runes too, and the rainbow has one version** ([[Brief H-1791 Card Symbols]]).
On the final page, asked "Go with this look and my four picks?": "Everything looks great. Let's fix the spacing for the energy costs tho as they
look a little misaligned with the number inside and with the rest of the icons". **So: the card's own colors for runes and rainbow, tags may go
live before Riot answers, tag letters in normal case, Deck stats unchanged** (the orchestrator's reading).
On releasing, the orchestrator asked: "keep the icons unreleased until Riot answers (my pick), or release them once they're tested?". RJ, 2026-12-24, relayed,
verbatim: "Let's get it ready for release once tested". **This replaces "Make them, but don't release them yet".**

## Are we allowed?
Policy wording was read from the raw pages on 2026-12-24.

| # | Fact | Source | As of |
|---|---|---|---|
| 1 | "Your App may only use Riftbound assets (including cards) provided by the Riot API. No external or unofficial materials." (official) | https://developer.riotgames.com/policies/riftbound and https://developer.riotgames.com/docs/riftbound | 2026-12-24 |
| 2 | "Products cannot closely resemble Riot's games or products in style or function". New features must also be audited on the product's portal page. (official) | https://developer.riotgames.com/policies/general | 2026-12-24 |
| 3 | The same page lists the Press Kit among assets to use, but "Riot logos, trademarks etc." from it only where "inevitable". The press page's direct downloads seen are Riot Games, VALORANT and TFT logos; no Riftbound icons seen (page HTML only, not every category opened). (official) | https://www.riotgames.com/en/press | 2026-12-24 |
| 4 | Legal Jibber Jabber licenses noncommercial "derivative works" of Riot's IP, subject to its rules. Section 3 names "icons" among the things not to take for a game or app; projects with a valid API key are allowed if they follow the API policies, which leads back to fact 1. Section 5 bars logos and trademarks. (official) | https://www.riotgames.com/en/legal | 2026-12-24 |
| 5 | None of these pages mentions cropping, tracing or redrawing card parts, keyword tag shapes, or whether a rune symbol counts as a logo or trademark. No Riftbound-specific fan-art or asset policy was found (a search, not proof that none exists). | pages above | 2026-12-24 |

| Option | What the policy says | Reading (inference, not Riot's words) |
|---|---|---|
| (a) Riot's own icon files | Not allowed as written: they don't come from the API (fact 1) | Wait for Riot's permission (RJ decided otherwise, see RJ's words) |
| (b) Icons cropped or traced from card images | Not addressed. The image comes from the API; permission to cut it up is not given | Weak ground. Tracing is weaker still. Don't |
| (c) Our own drawings | Not addressed. "Unofficial materials" and "closely resemble" both count against close copies | Lower risk when the drawing is plainly generic (a person, a crown). A redrawn rune symbol is a close copy |
| (d) Shapes and colours only | Not addressed | Lowest risk, with our own shades and font |

Facts 1 and 4 were read again on 2026-12-24 by the orchestrator, with the same result. Knowing them and the risk to
the API key, RJ decided to release the icons once tested. **That is RJ's decision, not Riot's permission.**

So RJ's "we're just getting it from riot pictures itself" covers showing the card picture. It does not clearly cover
taking the symbols out of it.

## Where icons could come from
| # | Fact | Source | As of |
|---|---|---|---|
| 6 | The content API has no icon, glyph or font fields; card media are only the card image and the illustration. | [[Riot Content API Live Shape]] L3, L9; `data/cards.json` 1.5.23 | 2026-12-24 |
| 7 | Riot's site hosts a full set of 24×24 SVG glyphs (0.5 to 4 KB each). Found by name: `rune_fury`, `rune_calm`, `rune_mind`, `rune_body`, `rune_chaos`, `rune_order`, `rune_rainbow`, `card_type_unit`, `card_type_spell`, `card_type_gear`, `card_type_legend`, `card_type_battlefield`, `card_type_rune`, `champion`, `might`, `exhaust`, `energy_1`. The gallery page itself links only `card_type_rune`, `might` and `artist`; the others were found by trying names. No licence text was seen with them. | glyph folder in the sources above | 2026-12-24 |
| 8 | The gallery's page data also carries domain and type icons as 64×64 PNG on `cmsassets.rgpub.io`. | https://playriftbound.com/en-us/card-gallery/ | 2026-12-24 |
| 9 | Not read: the Core Rules PDF (no PDF reader here), so whether it defines the symbols is `unverified`. A PR agency's Dropbox press kit and the UVS store marketing page exist; their contents and terms are `unverified`. | — | 2026-12-24 |

**Card text tokens.** The API text does carry tokens we could swap for icons. Meanings were read by comparing text with
the printed cards, except where noted. Counts are distinct cards.

| Token | Meaning | Cards |
|---|---|---|
| `[1]`, `[2]` … | Energy | 134 for `[1]` |
| `[A]` | One Power of any domain ([[Riot Content API Live Shape]] L25) | 167 |
| `[C]` | One Power of the card's own domain (L25) | 144 |
| `[S]`, `[M]` | Might | 361, 5 |
| `[T]`, `[E]` | Exhaust | 95, 6 |
| `[R]` `[G]` `[B]` `[O]` `[P]` `[Y]` | Fury, Calm, Mind, Body, Chaos, Order (read from the card text) | 1 to 3 each |
| `[>]` | The tag before it has a pointed right end | 82 |
| `[>>]` | A second tag follows inside the first one's effect (inference) | 3 |

Today the app shows these tokens as brackets on purpose ([[Keyword Explanations]] KW-058).

**Other sites (practice, not permission).** Piltover Archive serves the real rune symbol from its own host
(`cdn.piltoverarchive.com/colors/Fury.webp`, 1000 px). Riftbound.gg's page loads its own rarity icons. The League wiki
has a category of Riftbound icon files. None of the pages read states that Riot allowed it. RiftHunt, Riftmana and
TCGplayer were not checked.

## What the cards show
Official base-printing images (OGN, OGS, SFD, UNL, VEN, RAD); colours are the most common pixel value inside the shape, so
they vary by a few units between sets.

**Keyword tags:** a parallelogram leaning right, capitals in a slanted condensed font. When `[>]` follows, the right end
is an arrow point (seen on Reaction, Action, Empowered, Level, Deathknell).

| Colour on cards | Text | Keywords |
|---|---|---|
| Dark green `#107361` | white | Accelerate, Action, Ambush, Deploy, Flow, Hidden, Legion, Quick-Draw, Reaction, Repeat, Show Off |
| Magenta `#cc356e` | white | Assault, Backline, Disarm, Shield, Tank |
| Lime `#94b42a` | black | Deathknell, Deflect, Empowered, Ganking, Hunt, Level, Temporary |
| Grey `#717171` | white | Add, Buff, Burn, Empower, Equip, Mighty, Predict, Stun, Unique, Vision, Weaponmaster |

**Checked on three cards each (2026-12-24):** all 34 bracketed terms in the data, 102 cards, up to three sets per
keyword. A script looked for solid runs of each tag colour in the rules box and compared them with the keywords in the
card's text. All 102 showed the expected colour. 95 showed nothing else; the other 7 were checked by eye. The extra colour was a second tag in the
equipment bar (RAD-150, SFD-064, SFD-192) or the art or a coloured bar (UNL-117, OGN-279, SFD-190, SFD-191).
**None differ and none could not be checked.** Unique exists on exactly 3 cards, Backline on 4.
The printed shade varies a little: the Reaction tag on the Gold token (SFD-T03) is a lighter green. Alternate-art
printings were not checked. The groups look like timing,
combat, ongoing or triggered, and actions; that naming is an inference. **The colour is not in the API**, so the app
would need its own keyword-to-colour list. That conflicts with the "Riot data only, no curated tables" rule in
[[Current State]]; keeping this one list is the orchestrator's reading of RJ's coloring quote, which RJ accepted with ADR-0018 (2026-12-24).

**Domains:** the symbol sits in a coloured disc at the bottom right, and large on the rune card.

| Domain | Symbol | Card colour | Riot's SVG disc |
|---|---|---|---|
| Fury | Ring with three long spikes | `#df1620` | `#DF1620` |
| Calm | Leaf bud with a circle | `#4d8d31` | `#488C38` |
| Mind | Crescent with dots | `#0e6fa6` | `#0F6FA6` |
| Body | Faceted diamond between brackets | `#e77503` | `#E87600` |
| Chaos | Six-bladed swirl | `#6a3f93` | `#6A4094` |
| Order | Wings over a chain link | `#d3af00` | `#D2B400` |

No domain has no symbol (battlefields are grey). Two-domain cards show both discs.

**Card types:** a small capsule left of the type line. Unit is a hooded head, Champion Unit a helmet, Legend its own
helmet-like crest, Spell a swirl, Gear a cog, Rune a two-part swirl, Battlefield a banner. Signature spells and gear
keep the plain type's icon. Token units, gear and battlefields also keep their type's icon, with "TOKEN" added to the
word. The Buff and Empowered marker cards show no type icon.

**Other symbols on the cards (2026-12-24):** Might is a sword on a shield, beside the number and in card text. Also seen:
Energy (a number in a disc), Power (the domain symbol, or a rainbow one for any domain), Exhaust (a card with a turning
arrow), a small rarity gem at the bottom centre, and a brush before the artist name. The app shows all of these as words or
bracket tokens. RJ, relayed, verbatim: "There should also be a might icon". Ours is two crossed swords. The others are
drawn in the sample as "not asked for yet", except the brush.

**Power of any domain (2026-12-24).** RJ, relayed, verbatim: "And there should also be a generic power symbol as well. You
can find it as a rainbow tune on cards with hidden keywords". Confirmed on three official images with Hidden (RAD-107,
SFD-004, RAD-095): a small rainbow rune in "Hide now for ... to react with later for 0". Riot's text writes it as `[A]`.
All 44 cards that print the Hidden reminder use `[A]` there; 167 cards use it in all. The app would swap the icon in
wherever `[A]` appears in rules text and keyword reminders. Ours is an oval stone cut into six facets, one per domain.

## Rune height inside a tag, on the official cards (2026-12-24)
RJ, 2026-12-24: "The way it is now, smaller than the number. If I remember correctly, it's that way on official cards". Measured on nine official card pictures (744 px wide, from the `map.rgpub.io` addresses in `data/cards.json`), height of the white rune against the white energy circle in the same tag. Read off to about 1 px, so about 0.04.

| Rune | Card | Rune / circle, px | Part | Ours |
|---|---|---|---|---|
| Order | Noxian Emissary (VEN-128/166) | 21 / 26 | 0.81 | 0.76 |
| Order | Ambessa, Respected and Feared (VEN-136/166) | 19 / 25 | 0.76 | 0.76 |
| Body | Ambessa, The Wolf (VEN-084/166) | 20 / 25 | 0.80 | 0.82 |
| Body | Boneshiver (SFD-118/221) | 25 / 26 | 0.96 | 0.82 |
| Fury | Akali, Deadly Weapon (VEN-021/166) | 23 / 25 | 0.92 | 0.94 |
| Fury | Brittle Steel (VEN-003/166) | 25 / 26 | 0.96 | 0.94 |
| Fury | Shadow Fiend (VEN-014/166) | 25 / 25 | 1.00 | 0.94 |
| Fury | Blighted Battleaxe (UNL-019/219) | 27 / 25 | 1.08 | 0.94 |

- **Order and Body are lower than the circle** on these Vendetta cards, as RJ remembered. Gangplank, Naval (VEN-086/166) has no circle in its tag; its Body runes are 20 px high too.
- **It isn't the same in every set:** on Boneshiver (Spiritforged) Body is almost as high as the circle.
- **Fury is about as high as the circle**, a little lower or higher from card to card.

## Test: Riot's icons as crops of card images
Local test only, 2026-12-24. The page shows the API's own image address through a CSS window, with no icon files.
**The policy does not settle whether this is allowed:** it allows card images from the API and says nothing about showing
only a part. That it works is not permission.

| Icon | Clearest place | Printed size (px) | At 20 px on a 3x phone screen |
|---|---|---|---|
| Six runes | Discs at the top left of Legend cards; three images cover all six | 82 | Sharp (1.4 image px per screen px); still sharp at 24 |
| Seven card types | Capsule left of the type line | 40, symbol about 34 | Soft (0.7); fine at 2x |
| Might | Beside the number, top right | 38 × 46 | Slightly soft (0.8) |
| Any rune | Only seen inside the rules text | about 23 × 29 | Clearly soft (0.5) |

- **None is impossible, but some bring their background along.** Runes come as a clean coloured disc. Types come as a
  silver or gold symbol on a black disc, and Champion and Legend are gold because they were taken from gold-framed cards.
  Legend has art behind it; one plain brown card was used. Might comes on a grey box. Any rune sits on speckled white or on
  dark purple, so it needs a different card for each theme and shows a faint tile.
- **Best window per icon:** runes as a round disc, untouched. For the others, CSS filters and blending fade out the card
  background, leaving a dark symbol on light and a light one on dark, also on a selected filter. No file is made and nothing
  is traced, but it does change how Riot's picture looks, which the policy doesn't address either.
- **Good enough without SVGs?** Runes yes. Types and Might yes at 18 to 20 px, a little soft on 3x phones; not for large
  use. Any rune is the weakest: usable inline, soft. It is the only one where an SVG would clearly help at these sizes.
- **Light and dark:** all read on both with that treatment. Token has no icon of its own on cards.
- **Loading cost:** the API gives one size only, 744 × 1039 PNG (landscape 1039 × 744). The thumbnail and full
  addresses in our data are the same file. All 15 icons need 9 images, 7.1 MB in total, plus 0.7 MB for the dark any-rune
  tile. Riot's 15 SVG files are about 0.5 to 4 KB each. Images are cached for a year per data version, so the cost comes
  back with each data update. In memory each image takes about 3 MB when unpacked.
- **Upkeep:** each icon needs a hand-measured position on one card, to be rechecked when Riot changes an image. Icons
  are missing offline until the images have loaded once.

Checked by drawing the crops and the background treatment outside a browser. The test page itself had not been opened in a browser when this was written.

## SVG copies (made 2026-12-24)
SVG copies of all six runes, seven card types, Might and any-rune Power were made first. **The cleaned set is in the app:** 16 symbols
in `web/src/app/shared/card-text/symbol-art.ts` (RJ's release decision). The working files are only on RJ's laptop, in the main checkout's git-ignored
folder `.claude/orchestrator/kept/icons-session/mockups/riot-svg/` (seen there 2026-12-25, with `clean/` and `wiki-source/`; not needed to run or change the app). Raw wiki files, crops and mockups stay out of git, and no shape data goes into the brain. They were traced from the API's card images, not from the files on Riot's site.

- **How close (script, against the card pixels):** 94 to 99.7% overlap. At 48 px, 95% of each outline is within 0.2 px of
  the card's edge; the largest single gap is 0.5 px (the cloak points on Unit). By eye, enlarged, none differs visibly.
- **Traced from a large symbol (about 400 px):** Fury, Calm, Mind, Body and Chaos. The small discs on Legend cards, not used
  for tracing, show the same shapes.
- **May not be exact, because the source is small:** Order (66 px), Might (42), Legend (35), Champion (32), Rune (32), Unit
  (30), Spell (28), Battlefield (28), Gear (27). Tiny corners and thin points are a best match. Rune is the least certain.
  Any rune uses Rune's outline; its rainbow comes from a 28 px symbol, so its colours are approximate.
- **Order has two drawings on cards.** The small disc is simpler than the big one on the Order rune card. The copy follows
  the small disc, which players see on Legend cards.
- **Left out:** the print grain on the rune discs, and their gold ring.
- **Light and dark:** types, Might and a plain any rune take the text colour. Runes are a coloured disc with a white symbol
  in both themes. White on the light end of the Order disc is only 2.2:1, as printed, so its name must stay beside it.

Checked by redrawing the finished files with a script; not opened in a browser when this was written.

### The wiki's icons (RJ's source, 2026-12-24)
The League of Legends Wiki has SVGs for the six runes, Might, exhaust (tap), the Rune type and the any rune, and 64 px PNGs
for the other six card types. Its file page says the asset is copyrighted to Riot and may be used under the Legal
Jibber Jabber policy. **That is the wiki's statement; the stricter Riftbound policy (API assets only) still applies to our
app,** so releasing them is RJ's own decision.

- **The wiki's runes are simpler drawings than the round runes on Legend cards** (Mind has no dots, for example). They match the
  small runes printed inside card text, checked by eye on one card per domain. **RJ chose these, verbatim, for filters and card details: "The simple ones".**
- **Card types:** SVGs were traced from the PNGs and overlap the card pixels by 92 to 96%. Battlefield is the exception: the
  wiki's banner is narrower than the card's, so the copy traced from the card is used.
- **How cards print the tokens** (seen on eight cards): `[C]` is the card's own rune in its colour, without a disc; `[1]` is a filled circle
  with the number; `[T]` is the exhaust icon; `[>]` is the pointed end of the keyword tag before it; after Equip, the rune
  sits inside the tag. The full list is in the next section.
- **Tokens (card data):** 14 of 17 have a card type (11 units, 2 battlefields, 1 gear). Buff, Empowered and XP Tracker have none, so
  they get no icon.

## Bracket tokens in card text (2026-12-24)
Counted by script over `text` and `effect` of all 1,108 cards in `data/cards.json`; every distinct token is listed. What the
card prints was checked by eye on 30 cards.

| Token | Cards | Example | The card prints | We show |
|---|---|---|---|---|
| `[S]` | 370 | Lee Sin, Ascetic | Might symbol | Might icon |
| `[M]` | 5 | Arise! | The same Might symbol | Might icon |
| `[A]` | 168 | Baccai Witherclaw | Rainbow rune | Any-rune icon |
| `[C]`, card with one domain | 135 | Reckless Innovator | That domain's rune in its colour | That domain's rune |
| `[C]`, card with two domains | 9 | Forgefire Cape | **Rainbow rune** (seen on 7 of the 9) | Any-rune icon |
| `[R]` `[G]` `[B]` `[O]` `[P]` `[Y]` | 2, 1, 2, 1, 1, 3 (8 cards in all) | Twisted Fate, Gambler | Fury, Calm, Mind, Body, Chaos, Order rune (R, B and Y seen) | That domain's rune |
| `[T]` | 95 | Lee Sin, Ascetic | Exhaust symbol | Exhaust icon |
| `[E]` | 6 | Baited Hook | The same exhaust symbol | Exhaust icon |
| `[0]` to `[8]`, `[12]` | 0: 45, 1: 134, 2: 60, 3: 26, 4: 19, 5: 9, 6: 3, 7: 7, 8: 1, 12: 2 | Danger Zone | Number in a filled circle | The same |
| `[>]` | 83 | Undying Legion | Pointed end on the keyword tag before it; always follows a keyword | Pointed tag end |
| `[>>]` | 3 | Honeyfruit | Nothing of its own: the next pointed tag sits right against the last one | Joined tags |
| Keywords, with or without a number | 34 keywords | Blood Rush | Coloured tag, the number inside it | Coloured tag |

- **Costs inside the tag:** after Equip, Empower, Repeat and Flow, the symbols that follow directly sit **inside** the tag, in one
  colour: `[Equip] [C]`, `[Empower] [1][A][A]`. After Add they stay **outside**, in colour: `[Add] [1][A]`. With a dash
  (`[Equip] — [A]`) they stay outside too.
- **Keywords with a value in the data:** Assault 2 to 4, Burn 1, 2, 3 and 7, Deflect 2 and 3, Disarm 2, Hunt 2 and 3, Level 3, 6, 11 and 16,
  Predict 2, 3 and 5, Shield 2, 3 and 5. `[Level]` alone is on XP Tracker and prints as a tag.
- **No match: none.** Every token in `text` and `effect` has a meaning, and no `[E]` or number is anything else.
- **Brackets that aren't symbols** are only in a printing's `altText` or `extra`, which the app doesn't show: `[*]` (a bullet), `[NO TEXT]`, `[ADD]`.
- `stats.powerPips` only ever holds C, one to four of them (443 cards). The app shows `stats.power` as a number instead.

**Contrast on our surfaces (computed; icons need 3:1 only where they carry meaning alone).**
- **Printed disc colours:** the white symbol on the disc is Fury 4.91, Calm 4.13, Mind 5.46, Chaos 7.57, but **Body 2.99 and Order 2.05**.
  On white, the Order disc itself is also only 2.05. On the dark dialog, the Chaos disc is 1.88, Mind 2.61 and Fury 2.90.
- **Rainbow rune:** its yellow is 1.79 on white; red (4.29) and blue (5.29) carry the shape. On the dark dialog, blue is 2.70.

## Where each would go in the app
Places, sizes, colors and contrast are now in [[Brief H-1790 Keyword Tags]] and [[Brief H-1791 Card Symbols]]; the earlier table and contrast
notes here are replaced by them. Two findings behind those briefs:
- Dots alone become near-identical greys for color-blind users. Different icon shapes fix that, and the name stays beside the icon.
- At 16 px the symbols still read; 18 to 20 px is comfortable.

## Recommendation
All *default, proposed* until RJ decides.
1. **Keyword tags: do it.** CSS slanted shape, four colour groups in our own shades, the app's font, normal case. An
   unknown keyword gets grey. Rules text gets the pointed end, because its `[>]` token stands for it.
2. **Rune, type, Might and any-rune icons: exact SVG copies, released once tested (RJ 2026-12-24).** A redrawn
   symbol is not an asset the API provides, so the policy as written doesn't cover it. If Riot objects, one switch turns them off.

**Question for Riot (ready to paste; optional since RJ's release decision):**
> Hello! Our registered app (Rift Builder, a free Riftbound deck builder) shows card images from riftbound-content-v1.
> Players know the game by its symbols, so we would like to show the rune, card type, Might, Power and exhaust symbols next to
> their names in filters, card details and card text.
>
> 1. May we use SVG copies of these symbols, matching the ones on the card images, so they stay sharp at small sizes? Our copies are based on the files
>    on the League of Legends Wiki, and a few are redrawn from card images. They would only label game terms, never our app or brand.
> 2. Or may we use the clean SVG symbol files that your own card gallery uses? If so, should we link to them or keep a copy?
> 3. Or may we show them by displaying only that part of a card image the API gives us? We would load the same image
>    address, hide the rest, and on some icons fade out the background around the symbol.
>
> If none of these is OK, is there an approved set of symbols we can use? Thank you!

**Needs RJ:** see the open questions in [[Card Symbols and Keyword Tags]] and the questions in [[Brief H-1790 Keyword Tags]] and
[[Brief H-1791 Card Symbols]]. Answered 2026-12-24: exact SVG copies, released once tested; the simple runes; white tag text.

**Board items:** H-1790 to H-1799, texts handed to the orchestrator 2026-12-24.

## Conflicts / uncertainties
- "No external or unofficial materials" could be read to cover any non-Riot icon. The app already uses Material Symbols
  for its controls. Riot's answer would settle it.
- Whether Riot's glyph host may be linked from other sites is not stated; the folder is named `latest`, so files can
  change without notice.
- Three base printings per keyword were checked, so a one-off in another colour elsewhere would be missed. A keyword
  from a new set has no colour until someone adds it; it shows grey.

## Impacts
[[Card Symbols and Keyword Tags]], [[Keyword Explanations]], [[Card Search and Filters]], [[Your Decks Ownership View]], [[Design Direction]],
[[Riot Developer Rules]]
