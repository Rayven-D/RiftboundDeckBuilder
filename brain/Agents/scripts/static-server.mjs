// Serves a finished Angular build for the emulator tests, instead of `ng serve` (about 1.5 GB less memory).
// node static-server.mjs <folder with index.html> [port]
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
const root = resolve(process.argv[2]);
const port = Number(process.argv[3] ?? 4320);
if (!existsSync(join(root, 'index.html'))) throw new Error('no index.html in ' + root);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = resolve(join(root, path));
  const inside = file === root || file.startsWith(root + sep);
  if (!inside || !existsSync(file) || !statSync(file).isFile()) {
    if (!inside || extname(path)) return void res.writeHead(404).end();
    file = join(root, 'index.html'); // an app route
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}).listen(port, 'localhost', () => console.log(`serving ${root} on http://localhost:${port}`));
