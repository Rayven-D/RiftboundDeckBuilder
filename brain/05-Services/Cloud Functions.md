# Cloud Functions

Scaffold from H-836 (see [[Plan Friends and Trades]]). Later items add real callables.

## Layout
- `functions/`: TypeScript, `firebase-functions` v2 (callable `onCall`), `firebase-admin`, Node 22. Own `package.json` and lockfile.
  - `src/index.ts` exports every function (`ping` today). `src/config.ts` holds `REGION`. `src/guards.ts` holds `requireAuth(request)` (returns uid or throws `unauthenticated`) and `fail(code, message)` (typed `HttpsError`).
  - `test/*.test.ts`: Vitest, run against the emulators.
- `shared/` (repo root): pure TypeScript with no Angular or Firebase imports, used by both sides. Today: `shared/ping.ts`.
  - web: import as `@shared/ping` (path alias in `web/tsconfig.json`; `ng build` picks the files up from the import).
  - functions: import by relative path (`../../shared/ping`). `functions/tsconfig.json` has `rootDir: ".."`, so `shared/` compiles to `functions/lib/shared/` next to `lib/functions/src/`, and `main` is `lib/functions/src/index.js`. Deploy uploads `functions/` only, so the compiled copy is what runs. Do not use a path alias in functions (nothing rewrites it at runtime).
  - Tests for shared logic: add a spec on each side that imports it, or one in `functions/test/` (web `ng test` only scans `web/src`).

## Commands
- `cd functions; npm install; npm run build`
- `cd functions; npm run test:functions`: builds, then runs `firebase --config ../firebase.json emulators:exec --only functions,firestore,auth --project demo-rift-builder "npx vitest run"`. Needs Java 21 on PATH (prepend `C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot\bin` if an older Java comes first). Emulator ports are in `firebase.json` (functions 5001, firestore 8080, auth 9099).
- CI: `.github/workflows/functions-ci.yml` builds and tests on PRs into `dev`. It does not deploy.
- Deploy: `firebase deploy --only functions` (the `predeploy` in `firebase.json` builds). RJ runs this himself. The production hosting workflow is unchanged and does not deploy functions. `firebase.preview.json` is hosting-only (preview channels cannot hold functions), so it is untouched.

## Region
One constant, `REGION = 'us-south1'` in `functions/src/config.ts`. Cloud Run functions supports us-south1 (Dallas, 2nd gen only), which matches the Firestore location. Source: https://firebase.google.com/docs/functions/locations (checked 2026-12-04). The web client must pass the same region to `getFunctions(app, 'us-south1')`.

## Pattern for a callable
```ts
export const ping = onCall({ region: REGION }, (request): PingReply => pingReply(requireAuth(request)));
```
Always set `region: REGION`, call `requireAuth` first, throw with `fail(code, message)`, and keep the reply type in `shared/` so the client shares it.

## Gotchas
- Calling a callable over HTTP in tests: `POST http://127.0.0.1:5001/<project>/us-south1/<name>` with body `{"data": {...}}`; sign users up via the auth emulator REST `accounts:signUp` and send `Authorization: Bearer <idToken>`. Signed out gives HTTP 401 `UNAUTHENTICATED`. See `functions/test/ping.test.ts`.
- The emulator warns when the global Node differs from 22 and runs on the host Node; fine for tests.
- Call `initializeApp()` once, in `index.ts`; use `getFirestore()` from `firebase-admin/firestore` elsewhere.
- The `demo-` project id keeps the emulators offline from real services.
- The web lint rule that confines Firebase SDKs to the adapter folder does not cover `shared/`; keep it pure by hand.
