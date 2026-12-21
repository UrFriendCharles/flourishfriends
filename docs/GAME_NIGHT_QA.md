# Game Night QA evidence

## Test environment

Real Cloudflare local Worker with isolated copied source, assets and dependencies in `/workspace/night-qa`, listening on127.0.0.1:8788. `NIGHT_DISABLED_GAMES` is empty in this local snapshot only. No production records are used. Isolation prevents development hot reloads from invalidating multi-minute timer tests.

## Existing functionality

- `node scripts/threeCitiesCheck.mjs`: passed bank, solo, full TV and head-to-head checks (earlier run).
- `node scripts/clubSmokeTest.mjs`: passed full Club suite (earlier isolated run).
- `node scripts/clubH2hSmokeTest.mjs http://127.0.0.1:8788`: passed after refresh. Verifies two-seat limit, autonomous eleven-round progression, exact11–5 result, rematch and host-gated TV room. Nine-second reveals and four-second introductions mean this test legitimately takes about160seconds.

## Game Night

- Rule/model/room tests cover invalid actions, scoring, hidden projections, persistent room recovery, expiry, flags, duplicate actions and concurrency revisions.
- `scripts/nightSmokeTest.mjs` covers genuine WebSocket upgrades,16players plus TV, invitations/lock/revoke, authenticated reconnect, invalid/stale/duplicate rejection, async HTTP protection, full solo trivia, real30second trivia deadline and5second Cheat challenge window. Earlier controlled local p95 across16actions:17ms; this is not a production latency claim.
- `scripts/nightCompleteGames.mjs` plays the other13games through real sockets to completion, synchronizes TV, rematches and reconnects. Test policies read projected per-seat state, not the server's stored engine objects. Exact scoring is asserted for party games; poker total chips, Blackjack ten hands, Cheat card conservation, Bust threshold and board match targets are asserted.
- `scripts/nightBrowserTest.mjs` covers390px/1920px library/homepage and phone/TV interactions for first release games, including recipient naming, joining a share link, complete Tic-Tac-Toe round and solo trivia controls.
- `scripts/nightBoardsBrowserTest.mjs` covers local board matches, reload persistence, forced routing, disabled moves and contained Ultimate geometry at390px/1920px.
- `scripts/nightSurfacesBrowserTest.mjs` checks all15mobile/TV game surfaces, readonlyTV controls, private UI isolation, no page overflow and selected game actions.

## Limits of this evidence

Automated browser checks use installed Chromium with phone/TV viewports. Physical iOS Safari, Android devices and family testing are not claimed. These tests do not replace a manual accessibility audit or independent content fact review. CPU opponents are not part of this release.
