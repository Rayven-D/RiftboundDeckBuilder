/**
 * SPEC-001 CARD-086 (H-1810): the words that say a picture is a stand-in's. Each text is written here only. Whether a
 * picture has the label comes from the printing `printingOf` returns (`Printing.standIn`), never from the id's shape.
 */

/** (c): the chip on the picture tiles of Collection and Wishlist (`app-stand-in-chip`). */
export const STAND_IN_CHIP_TEXT = 'Stand-in';

/** (d): the muted words by the printing label where cards are listed with text lines (add results, trades). */
export const STAND_IN_LINE_TEXT = 'Stand-in picture';

/** (b): the sentence directly under the large picture in card details. */
export const STAND_IN_PICTURE_TEXT = `${STAND_IN_LINE_TEXT}. This printing may look different.`;

/** (c) Name: ", stand-in picture", said right after the printing label in a tile's names; '' for every other picture. */
export const standInNameSuffix = (standIn: boolean | undefined): string => (standIn ? ', stand-in picture' : '');
