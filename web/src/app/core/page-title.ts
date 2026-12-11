/**
 * SPEC-005 OWN-170 (a) / Brief No Middle Dot B1 (H-1212): browser tab titles read `<page> | Rift Builder`, more parts
 * joined by the same pipe (`<name> | Collection | Rift Builder`). A tab title is plain text, so layout can't separate
 * its parts; the pipe is the common web convention. Every title and the breadcrumb parser in `app.ts` go through here.
 */
export const APP_NAME = 'Rift Builder';
export const TITLE_SEP = ' | ';

/** `pageTitle('Kennen Tempo')` → "Kennen Tempo | Rift Builder"; empty parts are skipped. */
export const pageTitle = (...parts: string[]): string => [...parts.filter((p) => p.trim() !== ''), APP_NAME].join(TITLE_SEP);

/** The page parts of a title built by `pageTitle`, without the app name: "Ana | Collection | Rift Builder" → ["Ana", "Collection"]. */
export const titleParts = (title: string): string[] => {
  const parts = title.split(TITLE_SEP).map((p) => p.trim());
  if (parts.length && parts[parts.length - 1] === APP_NAME) parts.pop();
  return parts.filter(Boolean);
};
