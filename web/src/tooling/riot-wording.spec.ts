/// <reference types="node" />
// SPEC-020 AC 27 / SCAN-083 (H-1229, H-1237): the app never claims Riot approval or endorsement.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const f = join(dir, name);
    if (statSync(f).isDirectory()) return sources(f);
    return /\.(ts|html|md)$/.test(name) && !name.endsWith('.spec.ts') ? [f] : [];
  });
}

describe('SPEC-020 AC 27 / SCAN-082, SCAN-083 Riot data and policy wording', () => {
  it('AC 27 / SCAN-083 no string on the scan screen or anywhere in the app says "approved by Riot", "Riot approves" or "endorsed" (Riot\'s required "not endorsed" legal line excepted)', () => {
    const files = sources(join(process.cwd(), 'src'));
    expect(files.some((f) => /shared[\\/]scan[\\/]scan-text\.ts$/.test(f))).toBe(true);
    const claims: string[] = [];
    for (const f of files)
      for (const line of readFileSync(f, 'utf8').split(/\r?\n/))
        if (/approved by Riot|Riot approves|(?<!(not|n't) )endorsed/i.test(line)) claims.push(`${f}: ${line.trim()}`);
    expect(claims).toEqual([]);
    // The legal line is still there (the exception above is not hiding a missing footer).
    expect(readFileSync(join(process.cwd(), 'src/app/app.html'), 'utf8')).toContain("isn't endorsed by Riot Games");
  });
});
