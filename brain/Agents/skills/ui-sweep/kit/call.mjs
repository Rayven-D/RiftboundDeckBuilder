// Acts as another account without the browser: node call.mjs <a|b|c|r> <function> '<json data>'   (emulators only)
import { readFileSync } from 'node:fs';
const [who, fn, data = '{}'] = process.argv.slice(2);
const { accounts } = JSON.parse(readFileSync(new URL('./accounts.json', import.meta.url), 'utf8'));
const a = accounts.find((x) => x.tag === who);
const s = await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: a.email, password: a.password, returnSecureToken: true }) })).json();
const r = await fetch(`http://127.0.0.1:5001/demo-rift-builder/us-south1/${fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.idToken}` }, body: JSON.stringify({ data: JSON.parse(data) }) });
console.log(r.status, (await r.text()).slice(0, 600));
