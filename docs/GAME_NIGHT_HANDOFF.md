# Game Night: start here for AI or developer handoff

## What is already shipped

Repository: https://github.com/UrFriendCharles/flourishfriends

Production: https://flourishfriends.com/games (the original website remains at https://flourishfriends.com).

All 15 approved Game Night games shipped alongside the existing Flag Game, Three Cities and 0.5% Club. Do not start a replacement implementation. Phone-only, TV/controllers and remote modes share the authoritative room service. The four board games support asynchronous challenges; Four in a Row and both Tic-Tac-Toe games support same-device play. Solo trivia and the automated Blackjack dealer are implemented.

Shared features include QR/code joining, revocable invitations, reconnect credentials, host controls, rematches, scoreboards, countdowns, mute controls, typed discussion, host content imports and per-game flags. The completion matrix is in [GAME_NIGHT_PROGRESS.md](../GAME_NIGHT_PROGRESS.md).

## Owner's latest direction

The owner said device testing is fine and wants another AI to be able to resume without repeating research. Treat physical-device testing as accepted/non-blocking, not as the first roadmap phase. This does not mean physical iOS/Android tests were conducted; recorded automated browser evidence uses Chromium viewports.

This handoff documents the post-release roadmap; it does not start those feature implementations. The proposed roadmap was a recommendation, not a dated commitment. Follow the next user's chosen scope. Do not infer approval to buy services, send notifications, introduce accounts or replace infrastructure.

## Reading order and source of truth

1. [GAME_NIGHT_PROGRESS.md](../GAME_NIGHT_PROGRESS.md): shipped checklist, architecture decisions, test/release history and known limitations.
2. [GAME_NIGHT_ROADMAP.md](GAME_NIGHT_ROADMAP.md): ordered post-release candidates, acceptance criteria and exact suggested first task.
3. [GAME_NIGHT_OPERATIONS.md](GAME_NIGHT_OPERATIONS.md): local setup, flags, release and rollback.
4. [GAME_NIGHT_PROTOCOL.md](GAME_NIGHT_PROTOCOL.md): routes, scoped credentials, projections, expiry, imports and discussion.
5. [GAME_NIGHT_QA.md](GAME_NIGHT_QA.md): actual checks performed, commands, timing and evidence limits.
6. [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md), the license audit and per-engine contracts before importing resources or changing rules.
7. [GAME_NIGHT_MASTER_PLAN.md](GAME_NIGHT_MASTER_PLAN.md): historical V3 requirements. Its phases are not an unimplemented backlog; compare against the shipped checklist first.

The root progress file is canonical. `docs/GAME_NIGHT_PROGRESS.md` points to it. `IMPLEMENTATION_PLAN.md` and older README sections may describe earlier platform stages; inspect actual source and the current progress file before assuming work is missing.

## Code map

| Location | Responsibility |
|---|---|
| `src/App.tsx`, `src/screens/PlatformHome.tsx` | Legacy application and Game Night entry route |
| `src/gameNight/NightApp.tsx`, `night.css` | Library, phone/TV controllers, local boards, sharing, discussion and content editor |
| `src/gameNight/catalog.ts` | Game names, counts, mode labels and instructions |
| `src/gameNight/boards.ts` | Four board reducers, private identity projection, legal moves and old-draw recovery |
| `src/gameNight/party.ts`, `triviaBank.ts` | Seven party reducers, original content, imports and family text guard |
| `src/gameNight/cards.ts` | Poker, Blackjack, Cheat and Bust or Stay |
| `src/gameNight/boards.md`, `cards.md` | Engine contracts, exact deck/rule decisions and reuse rationale |
| `worker/index.ts` | Existing routes plus Game Night routing and origin checks |
| `worker/nightRoom.ts` | Durable Object: authentication, storage, revisions, deduplication, alarms, flags, invitations and chat |
| `worker/nightEngine.ts` | Game-family adapter; authoritative randomness and projection dispatch |
| `worker/gameRoom.ts`, `clubRoom.ts` | Existing games; preserve during unrelated changes |
| `src/components/QrCode.tsx` | Existing reusable QR renderer |
| `scripts/night*.mjs`, `*.test.mjs` | Browser, socket, model and room-recovery regression tests |
| `wrangler.jsonc`, `.github/workflows/game-night.yml` | Existing production configuration and automated checks |

Pure reducers return state or reject invalid moves. Clients render projections; they do not own the rules. Never send deck order, other players' hands, private identities, hidden targets or captain keys to the wrong role. Invitation tokens are intentionally shareable; host and reconnect credentials are not.

## Recorded release checkpoint

These are historical verification references, not a substitute for inspecting the current branch and live deployment:

- PR #4 merged as `2c34ceb9dbc9c4753177f8bd836cf5c334012f34`: first two games enabled.
- PR #5 merged as `71bf7ab16bde909aa5162d4aa130b97f6255d477`: all 15 enabled and shared platform complete.
- PR #6 merged as `29a819300b33c72e6ff8733359a6b71d98aad023`: terminal Ultimate draw and safe recovery of older persisted draws.
- Final game release verified at Cloudflare version `cf720cb0-772e-4ce6-ba05-089533150ffb`, deployment `dbc41ac6-e415-4956-9325-3092a1bc1084`, 100% traffic.
- 61 unit/model/content/room tests passed, plus build, type checking, lint and GitHub CI. Existing Fast Refresh and bundle-size warnings were non-blocking.
- Production checks completed all games, scoring/conservation, rematch/reconnect, all phone/TV surfaces, invitation revocation and discussion. The final Ultimate draw replay passed 68 reachable legal moves, TV agreement and rematch.
- Controlled production 16-phone-plus-TV action p95 was 42ms during the all-games verification (target below 500ms).

## First commands in a fresh session

Work from the clone root; do not assume the old Cloud machine or `/workspace` snapshots still exist.

```bash
git status --short
git remote -v
git fetch origin
git log -5 --oneline
node --version
npm ci
npm test
npm run test:typecheck
npm run build
npm run lint
```

Inspect and preserve existing edits. Use Node 24 and the npm lockfile. Create a branch from the current intended base; do not blindly reset, force-push or recreate already shipped code. Check any newer AGENTS.md instructions.

For multiplayer/browser development, start `npx wrangler dev --local --port 8787` after a build. `npm run dev` provides the Vite interface and existing `/api`/`/ws` proxy. Check available ports before binding; use the environment's documented preview guidance when a preview is requested.

## Verification recipes

Use a stable local Worker. Hot reloads can interrupt long timer tests; use a separate copy if editing concurrently. Do not treat reload-related failures as proven regressions, and do not ignore reproducible failures.

```bash
npm run test:night:integration -- http://localhost:8787 --all
npm run test:night:complete -- http://localhost:8787
npm run test:night:browser -- http://localhost:8787
npm run test:night:surfaces -- http://localhost:8787
npm run test:night:boards -- http://localhost:8787
npm run test:night:invitations -- http://localhost:8787
npm run test:night:discussion -- http://localhost:8787
npm run test:night:ultimate-draw -- http://localhost:8787
node scripts/threeCitiesCheck.mjs http://localhost:8787
node scripts/clubSmokeTest.mjs http://localhost:8787
node scripts/clubH2hSmokeTest.mjs http://localhost:8787
```

`CHROMIUM_PATH` selects an installed compatible browser (CI uses `/usr/bin/google-chrome`; the previous Cloud machine used `/usr/bin/chromium`). `artifacts/` contains generated screenshots and is ignored by Git. Club H2H legitimately takes roughly 160 seconds because of its introductions/reveals.

Room creation is limited per IP. Run broad suites sequentially and allow about 60 seconds between bursts; do not weaken production limits to make tests pass. Prefer local disposable rooms. Broad production suites should only run when deployment verification warrants them, and must never modify existing user rooms.

On the previous Cloud environment, external Node HTTP/WebSocket requests needed `NODE_USE_ENV_PROXY=1` to use its configured proxy; curl and Chromium already worked. This is environment-specific. A direct Node connection failure alone does not establish a site outage. Do not bypass TLS checks or network policy.

## Release and rollback

Cloudflare Workers Builds deploys `main` using the existing configuration. Use normal PRs, wait for required checks, merge, and verify the live site and feature endpoint (`GET /api/night/games`). The previous Cloud CLI lacked direct Wrangler authentication, while connected GitHub/Cloudflare tools worked; credentials must be checked anew, never assumed or copied into documentation.

Keep `GameRoom`, `ClubRoom`, `NightRoom` and previous migrations. Game Night state is schema-versioned. Unknown versions must fail closed; upgrades must preserve credentials, boards/scores and expiry. Never delete user data or assume rolling back code also rolls back storage.

`NIGHT_DISABLED_GAMES` is a comma-separated server-side list; `*` disables Game Night, empty enables all 15. Disable an affected game if necessary through the established configuration workflow. Consult the live configuration before deploying so dashboard values are not accidentally overwritten.

## Exact next action

Read the roadmap, inspect the current bundle and choose the first bounded post-release improvement in the requested scope. Recommended first implementation: lazy-load the Game Night route so the legacy homepage does not eagerly download the new interface. Record before/after output, preserve all routes and run the relevant browser/legacy checks. Do not restart the device-testing phase.

After each coherent change, update the roadmap and progress file with files changed, commands/results, commit/PR/deployment references, limitations and one exact next step. If interrupted, write that checkpoint before ending; do not promise unattended continuation.

## Copyable prompt for another AI

> Continue Flourish Friends from its existing repository, not from scratch. Read AGENTS.md, docs/GAME_NIGHT_HANDOFF.md, GAME_NIGHT_PROGRESS.md and docs/GAME_NIGHT_ROADMAP.md first. The 15-game platform is shipped; device QA is accepted as non-blocking. Inspect current Git/live state, preserve existing games, Cloudflare resources, private projections and persisted rooms, then work on the requested post-release roadmap scope. Start with the documented bounded next task when appropriate. Use normal PR/CI/deployment checks and keep the progress/roadmap checkpoint current. Do not rebuild completed systems or claim tests/deployments you have not verified.
