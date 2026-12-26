// TEMPORARY, never merged (H-2000): Home's file and the app's start in a finished build, plain and gzip.
// node tmp-home-size.mjs <name> <folder of the build that holds index.html>
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
const [name, dir] = process.argv.slice(2);
const kb = (n) => `${(n / 1000).toFixed(2)} kB`;
const read = (f) => readFileSync(join(dir, f));
const show = (what, files) => {
  const all = files.map(read);
  console.log(`SIZE | ${name} | ${what} | ${files.length} file(s) | ${kb(all.reduce((s, b) => s + b.length, 0))} | gzip ${kb(all.reduce((s, b) => s + gzipSync(b).length, 0))}`);
};
const js = readdirSync(dir).filter((f) => f.endsWith('.js'));
const home = js.filter((f) => /app-home-page/.test(read(f)) && /hero-lede/.test(read(f)));
if (!home.length) throw new Error(`${name}: no file with Home in it`);
show('Home', home);
const index = read('index.html').toString();
show('start (index.html asks for these)', js.concat(readdirSync(dir).filter((f) => f.endsWith('.css'))).filter((f) => index.includes(f)));
show('all scripts', js);
