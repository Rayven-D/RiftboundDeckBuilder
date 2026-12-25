// SPEC-010 SYNC-101 checks 1 and 2 (H-180, AC 66). Check 1 runs in every build (scripts/build.mjs) and here;
// check 2 is `npm run check:privacy-release`, run only by the release step and the production deploy.
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import packageJson from '../../package.json';
import {
  BLANK_MARKERS,
  NOTICE_PATH,
  RELEASE_MARKER,
  RELEASE_MESSAGE,
  blanksMessage,
  checkPrivacyRelease,
  findNoticeBlanks,
} from '../../scripts/privacy-notice-checks.mjs';

// ng test runs from web/, so the paths are relative to the package root.
const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');
const notice = () => read(NOTICE_PATH);
const DATE_MARKER = '[set on release: date dev → main ships sign-in]';
/** SYNC-174 (c): the shipped notice keeps "Effective 2026-11-25"; "Last updated" was the 2026-12-10 release date. */
const FRIENDS_MARKER = '[set on release: date dev → main ships friends]';
/** SPEC-020 SCAN-084 (H-1229): the 0.8 camera text shipped with the 2026-12-13 release; the 2026-12-15 release (What's new line) dated "Last updated". */
const SCAN_MARKER = '[set on release: date dev → main ships camera scan]';
/** SPEC-021 / SYNC-187 (H-1622): privacy notice 0.12 (the price lines) is in, so "Last updated" waits for the release that ships it. */
const PRICES_MARKER = '[set on release: date dev → main ships prices]';
/** H-1829: privacy notice 0.13 (the kept new deck) is in, so "Last updated" waits for the release that ships it. */
const DECK_MARKER = '[set on release: date dev → main ships the guided New deck]';
const SHIPPED_LINE = /Effective 2026-11-25\r?\n\r?\nLast updated \[set on release: date dev → main ships the guided New deck\]/;
/** The notice text with both release-day markers, as it was before a release step. */
const unreleased = () => {
  const text = notice();
  expect(text).toMatch(SHIPPED_LINE);
  return text.replace(SHIPPED_LINE, `Effective ${DATE_MARKER}\n\nLast updated ${DATE_MARKER}`);
};

describe('SPEC-010 SYNC-101 check 1: no RJ or builder blank in the notice text (every build)', () => {
  it('SYNC-101 / AC 66 the scanned file is the notice text source the /privacy page renders from', () => {
    expect(NOTICE_PATH).toBe('src/app/core/privacy/privacy-notice.md');
    expect(read('src/app/core/privacy/privacy-notice-text.ts')).toContain("from './privacy-notice.md'");
  });

  it('SYNC-101 / AC 66 the shipped notice text holds neither "[RJ" nor "[builder"', () => {
    expect(BLANK_MARKERS).toEqual(['[RJ', '[builder']);
    expect(findNoticeBlanks(notice())).toEqual([]);
  });

  it('SYNC-103 / AC 66 (v0.17.2) the notice text holds none of the removed location and product strings (case-sensitive)', () => {
    const text = notice();
    for (const s of ['Dallas', 'Texas', 'us-south1', 'Firestore', 'Firebase Authentication', 'Firebase Hosting', 'or system']) {
      expect(text, s).not.toContain(s);
    }
    expect(text).toContain('Your data is stored by Google Firebase in the United States.');
    expect(text).toContain('remembers your light or dark theme on that device');
  });

  it('SYNC-101 / AC 66 a blank such as "[RJ/builder: image host name]", "[RJ: name]" or "[builder: x]" fails it', () => {
    expect(findNoticeBlanks('Who receives it [RJ/builder: image host name].')).toEqual(['[RJ']);
    expect(findNoticeBlanks('Contact: [RJ: email]')).toEqual(['[RJ']);
    expect(findNoticeBlanks('Host [builder: x] and [RJ: y]')).toEqual(['[RJ', '[builder']);
    expect(blanksMessage(['[RJ'])).toBe(`Privacy notice has unfilled blanks: "[RJ" in ${NOTICE_PATH}.`);
  });

  it('SYNC-101 / AC 66 it is case-sensitive and does not match markdown links, template bindings or the release-day date', () => {
    expect(findNoticeBlanks('[Privacy](/privacy) [routerLink]="x" [rj: lower] [Builder: upper]')).toEqual([]);
    expect(findNoticeBlanks(`Effective ${DATE_MARKER}`)).toEqual([]);
  });

  it('SYNC-101 check 1 runs in every build: scripts/build.mjs fails on a blank before ng build', () => {
    const build = read('scripts/build.mjs');
    expect(build).toContain('findNoticeBlanks(readFileSync(resolve(webDir, NOTICE_PATH)');
    expect(build.indexOf('findNoticeBlanks(readFileSync')).toBeLessThan(build.indexOf('ngBuildArgs(configuration'));
  });
});

describe('SPEC-010 SYNC-101 check 2: the release-day date is filled (release step and production deploy only)', () => {
  it('SYNC-101 / AC 66 fails and names the marker while "[set on release" remains (the notice with the markers put back)', () => {
    expect(RELEASE_MARKER).toBe('[set on release');
    expect(checkPrivacyRelease(unreleased())).toEqual({ ok: false, message: RELEASE_MESSAGE });
    expect(RELEASE_MESSAGE).toContain('"[set on release"');
  });

  it("SYNC-101 / AC 66 passes once both markers are replaced with the day's date; one left still fails", () => {
    expect(checkPrivacyRelease(unreleased().replaceAll(DATE_MARKER, '2026-12-02'))).toEqual({ ok: true });
    expect(checkPrivacyRelease(unreleased().replace(DATE_MARKER, '2026-12-02'))).toEqual({
      ok: false,
      message: RELEASE_MESSAGE,
    });
  });

  it('SYNC-174 (c) / SYNC-101 / AC 66 / H-1622 / H-1829 effective stays 2026-11-25; "Last updated" waits for the 0.13 release, so check 2 fails until it is dated, and passes with a date', () => {
    expect(notice()).toMatch(SHIPPED_LINE);
    expect(checkPrivacyRelease(notice())).toEqual({ ok: false, message: RELEASE_MESSAGE });
    expect(checkPrivacyRelease(notice().replace(DECK_MARKER, '2026-12-31'))).toEqual({ ok: true });
    expect(checkPrivacyRelease(notice().replace(DECK_MARKER, PRICES_MARKER))).toEqual({ ok: false, message: RELEASE_MESSAGE });
    expect(checkPrivacyRelease(notice().replace(DECK_MARKER, SCAN_MARKER))).toEqual({ ok: false, message: RELEASE_MESSAGE });
    expect(checkPrivacyRelease(notice().replace(DECK_MARKER, FRIENDS_MARKER))).toEqual({ ok: false, message: RELEASE_MESSAGE });
  });

  it('SYNC-101 check 2 is an npm script run by the main deploy workflow and the firebase.json hosting predeploy, never by build, test, lint or the preview deploy', () => {
    const scripts = packageJson.scripts as Record<string, string>;
    expect(scripts['check:privacy-release']).toBe('node scripts/check-privacy-release.mjs');
    for (const name of ['test', 'lint', 'build', 'build:preview', 'deploy:preview']) {
      expect(scripts[name]).not.toContain('privacy');
    }
    expect(read('scripts/build.mjs')).not.toContain('checkPrivacyRelease');

    const workflow = read('../.github/workflows/firebase-hosting-deploy.yml');
    expect(workflow).toContain('run: npm --prefix web run check:privacy-release');
    expect(workflow.indexOf('check:privacy-release')).toBeLessThan(workflow.indexOf('action-hosting-deploy'));

    const prod = JSON.parse(read('../firebase.json')) as { hosting: { predeploy: string[] } };
    expect(prod.hosting.predeploy[0]).toBe('npm --prefix web run check:privacy-release');
    const preview = JSON.parse(read('../firebase.preview.json')) as { hosting: { predeploy: string[] } };
    expect(preview.hosting.predeploy.join(' ')).not.toContain('privacy');
  });
});
