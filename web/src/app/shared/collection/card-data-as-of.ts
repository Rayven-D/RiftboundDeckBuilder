/**
 * SPEC-007 COLL-124: the "Card data as of <date>" line. Pure: no Angular, no storage.
 *
 * The date is the date part of the snapshot's `source.lastUpdated`, read from `catalogVersion`
 * (`${schemaVersion}+${source.lastUpdated}`, SPEC-001 CARD-068). The live value is
 * `0.3+2026-12-07T17:46:38.192749+00:00`, whose `lastUpdated` holds a `+` of its own, so the text is split at the
 * **first** `+` only (CARD-068 0.6.6) and its first 10 characters must be a real `YYYY-MM-DD` date. Anything else
 * (the generated test catalog `generated`, `test-data-…`, an epoch number, `2026-02-30`) gives null: the line is
 * left out, never invented (COLL-124 (d)).
 */
import { formatReleaseDate, isIsoDate } from '../changelog/changelog';

/** COLL-124 (c): the `YYYY-MM-DD` date part of `catalogVersion`, or null when there is none. */
export function catalogDate(catalogVersion: string | null | undefined): string | null {
  if (!catalogVersion) return null;
  const plus = catalogVersion.indexOf('+');
  if (plus < 0) return null;
  const date = catalogVersion.slice(plus + 1, plus + 11);
  return isIsoDate(date) ? date : null;
}

/** COLL-124 (b): `Card data as of December 7, 2026` (LOG-021 form, a calendar date), or null to leave the line out. */
export function cardDataAsOf(catalogVersion: string | null | undefined): string | null {
  const date = catalogDate(catalogVersion);
  return date === null ? null : `Card data as of ${formatReleaseDate(date)}`;
}
