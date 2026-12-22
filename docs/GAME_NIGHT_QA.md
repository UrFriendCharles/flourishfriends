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

## First production increment verified

Against `https://flourishfriends.com`, with only Tic-Tac-Toe and Buzzer Trivia enabled:

- `NODE_USE_ENV_PROXY=1 node scripts/nightSmokeTest.mjs https://flourishfriends.com`: exit0; async moves, invalid/stale/duplicate actions, credentialed reconnect, private state protection, invite lock/revoke,16phones plus TV, full ten-question solo trivia and real30second deadline. Controlled action p95 for this run:33ms across16samples.
- `NODE_USE_ENV_PROXY=1 node scripts/nightBrowserTest.mjs https://flourishfriends.com`: exit0 at390px and1920px; library and legacy homepage, two phone browser contexts joining an invitation, full Tic-Tac-Toe round synchronized to read-only TV, solo trivia answering and next-round controls.
- Production homepage screenshot `artifacts/production-home.png` inspected: all existing game cards and Game Night render; no browser runtime errors. Automated homepage check now explicitly waits for its rendered text before asserting presence.

`NODE_USE_ENV_PROXY=1` is needed for external Node HTTP/WebSocket clients in this Cloud environment. Direct Node requests can fail while curl/Chromium succeed through the inherited proxy; this was a client network configuration issue, not a production failure.

## Production first increment

First deployment38630390-38d6-4aab-8a86-a92b22679564 verified at https://flourishfriends.com/games. `NODE_USE_ENV_PROXY=1 node scripts/nightSmokeTest.mjs https://flourishfriends.com` and equivalent nightBrowserTest both exited0. Full enabled gameplay, invitations, reconnect, actual30second deadline, mobile/TV and legacy homepage passed. Production controlled16action p95=33ms. Node in this environment requires its configured outbound proxy; direct fetch refuses connections and does not indicate a site outage.

## All-games production release verification

After `/api/night/games` reported all15games enabled and `/games` served `index-Cru4RTBc.js`:

- `NODE_USE_ENV_PROXY=1 node scripts/nightSmokeTest.mjs https://flourishfriends.com --all`: exit0. All15starts, secret projections, async authorization, stale/duplicate/invalid moves, authenticated reconnect, invite revoke/lock, real30second trivia timeout, ten-question trivia completion and real5second Cheat challenge alarm.16player/TV controlled p95:42ms.
- `NODE_USE_ENV_PROXY=1 node scripts/nightCompleteGames.mjs https://flourishfriends.com`: exit0. All13remaining games complete through authoritative production sockets with exact party scoring, chip/card conservation or match-target checks, synchronized TV outcomes, rematch and reconnect. The suite uses existing validated actions; it does not inject state. Ultimate's covered outcome here is a win; terminal global draw is verified separately by `nightUltimateDraw.mjs` after its fix deploys.
- `NODE_USE_ENV_PROXY=1 node scripts/nightSurfacesBrowserTest.mjs https://flourishfriends.com`: exit0. All15mobile390px andTV1920px surfaces, private UI isolation, readonlyTV, available phone controls, no overflow and no browser runtime errors.

Broad production suites were separated by room-creation cooldowns to respect the configured per-IP burst limit. Only disposable new rooms were created; existing user rooms were not changed.

Final production browser group also exited 0:
- `nightBrowserTest.mjs`: phone/TV online play, full Tic-Tac-Toe round, solo trivia and existing homepage.
- `nightInvitationsBrowserTest.mjs`: typed-code guest and TV receive revocable opaque URLs, revocation refreshes links/QR, stale links reject and fresh links join.
- `nightDiscussionBrowserTest.mjs`: two-phone discussion, read-only TV, reconnect history, same-device best-of-one/five selection and reset.

Final automated suite: 61 passing tests. The Ultimate draw correction additionally recovers valid older persisted draws without changing their board, scores, credentials, activity timestamp or expiry. Its 68-move reachable replay is included in CI and run against the final deployed release.
