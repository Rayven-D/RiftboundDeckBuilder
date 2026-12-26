/**
 * H-2000: Home and Tournaments link to Riot's card pictures (SPEC-017 HOME-042). The browser tests never ask Riot's
 * server: every request for a card picture is answered here with one plain drawing of the real size.
 */
import type { BrowserContext, Route } from '@playwright/test';

export const PICTURE_URL = /rgpub\.io/;
const DRAWING =
  '<svg xmlns="http://www.w3.org/2000/svg" width="744" height="1039" viewBox="0 0 744 1039"><rect width="744" height="1039" fill="#2f4858"/><rect x="40" y="40" width="664" height="560" fill="#8fb8c9"/></svg>';

/** 'OGN-009' of '.../ogn009298card_image_mockup.png' (three figures, then the set's size). */
export function pictureCode(url: string): string {
  const m = /\/([a-z]{3})(\d{3})\d*card_image/.exec(url);
  return m ? `${m[1].toUpperCase()}-${m[2]}` : url;
}

export const answerPicture = (route: Route) =>
  route.fulfill({ contentType: 'image/svg+xml', headers: { 'cache-control': 'public, max-age=86400' }, body: DRAWING });

export async function standInPictures(context: BrowserContext): Promise<void> {
  await context.route(PICTURE_URL, answerPicture);
}
