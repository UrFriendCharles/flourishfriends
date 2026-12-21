# Game Night operations

Game Night extends the existing Worker (`flag-quiz`) and assets. Existing flag, Three Cities and Club rooms retain their original namespaces, classes and routes. `NightRoom` is added by migration v3; never remove previous migrations or delete existing room namespaces.

## Local verification

Use Node 24 and `npm ci`. Build with `npm run build`, lint with `npm run lint`. Start the existing Wrangler dev command on port 8787 to verify actual WebSocket upgrades and Durable Object storage. The Vite dev proxy already sends `/api` and `/ws` to that port.

Game Night test entry points are `src/gameNight/*.test.mjs`, `worker/nightRoom.test.mjs`, `scripts/nightSmokeTest.mjs`, and `scripts/nightBrowserTest.mjs`. Browser tests use `playwright-core` with `CHROMIUM_PATH` pointing to an installed compatible Chromium binary. The real Worker tests create disposable game rooms; do not point broad suites at production unless intentionally validating new rooms.

Legacy regression commands remain `node scripts/threeCitiesCheck.mjs`, `node scripts/clubSmokeTest.mjs`, and `node scripts/clubH2hSmokeTest.mjs`. Run sequentially against a stable build: Wrangler hot reloads interrupt long tests.

## Release controls

`NIGHT_DISABLED_GAMES` is a comma-separated server-side list of game IDs; `*` disables the entire new platform. `/api/night/games` returns enabled IDs for the library. Set controls through the same deployment configuration used by the project; inspect current settings before deploying so dashboard values are not accidentally overwritten. Do not advertise a disabled game as available.

The documented production workflow is Cloudflare Workers Builds on `main`. Normal PRs preserve repository protections. CI/build success is necessary; verify https://flourishfriends.com after deployment before reporting a release. Record exact deployed version, Git commit and verification results in GAME_NIGHT_PROGRESS.md.

## Room state

Game Night uses six-letter codes and its own `/api/night/rooms` and `/ws/night` routes, preserving legacy four-letter joining. The host is also a player. TV connections receive only public projections and cannot act. Public player IDs are never reconnect credentials. Private credentials are stored on the joining browser; clearing browser storage loses that seat's credential.

Live rooms expire after 24 hours of inactivity; asynchronous board challenges expire after seven days. State persists without an open WebSocket. Alarms recover game phase deadlines and expiry without continuously polling idle games. Async games have no live turn deadline. Room expiry removes that room's own state and credentials only.

Future CPU strategies should consume the same projected player state and submit the same validated actions as humans. No paid AI or unsupported CPU mode is exposed.

## Rollback

Prefer disabling a failing new game while preserving existing room bindings. Code rollback does not roll back Durable Object data. Migration v3 is additive: never try to undo it by deleting legacy resources. Check compatibility of persisted `schemaVersion` before deploying any previous version that reads new rooms.
