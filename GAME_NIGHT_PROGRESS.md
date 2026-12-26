# Flourish Friends: Game Night progress

## Implementation and release status

All 15 approved games are implemented and enabled at https://flourishfriends.com/games. The existing Flag Game, Three Cities and 0.5% Club remain available. Production gameplay, phone/TV screens, invitations, reconnection and private projections have been verified. This file records the tested game releases; Cloudflare's current deployment identifier may change on later documentation-only deployments.

## Game completion checklist

| Game | Rules and scoring | Phone / TV / remote | Additional required modes | Live verification |
|---|---|---|---|---|
| Buzzer Trivia | ✓ | ✓ | Solo practice | ✓ |
| Quips | ✓ | ✓ | Anonymous writing and voting | ✓ |
| Read My Mind | ✓ | ✓ | Private target and typed clue | ✓ |
| Think Alike | ✓ | ✓ | Host answer merging | ✓ |
| Colour Clues | ✓ | ✓ | Two clue phases | ✓ |
| Spymaster | ✓ | ✓ | Private captain key | ✓ |
| Imposter (formerly Cover Blown) | ✓ | ✓ | Private role and runoff; see December 25 update | Original version only |
| Poker | ✓ | ✓ | Side pots, split pots, short all-ins | ✓ |
| Blackjack | ✓ | ✓ | Solo automated dealer | ✓ |
| Cheat | ✓ | ✓ | Server challenge window | ✓ |
| Bust or Stay | ✓ | ✓ | Deck exhaustion and tied threshold | ✓ |
| Who Is It? | ✓ | ✓ | Asynchronous challenges | ✓ |
| Four in a Row | ✓ | ✓ | Asynchronous and same-device | ✓ |
| Tic-Tac-Toe | ✓ | ✓ | Asynchronous, same-device, series 1/3/5 | ✓ |
| Ultimate Tic-Tac-Toe | ✓ | ✓ | Asynchronous and same-device | ✓ |

## Architecture and infrastructure

- Existing React, TypeScript, Vite, npm, branding and QR renderer retained. No replacement multiplayer backend, DNS changes or purchases.
- Existing Worker `flag-quiz`, `GameRoom` and `ClubRoom` remain intact. New `NightRoom` uses the same hibernating WebSocket / Durable Object pattern, with additive migration v3.
- Six-letter Game Night codes avoid the legacy four-letter namespace. Authoritative reducers validate moves, revisions and duplicate action IDs.
- Host and reconnect credentials are private. Revocable invitation tokens are deliberately shareable in phone/TV QR metadata and cannot authorize host controls or reclaim a seat.
- Exact persisted alarms recover timers. Live rooms expire after 24 hours of inactivity; async default is seven days, configurable from 1–30 days. Unknown schema versions fail closed without deleting data.
- Host-only content import/editing validates atomically and keeps future packs out of public projections. Remote discussion persists up to 30 messages, uses the shared family guard, and does not invalidate game moves.
- `NIGHT_DISABLED_GAMES` supports individual IDs or `*`; empty enables all 15. Rollback guidance is in docs/GAME_NIGHT_OPERATIONS.md.
- Production DO bindings: `GAME_ROOM` bef0deef97234d448750d281510f02b4; `CLUB_ROOM` 5b78c2856add4becb4ae32f48b6a4098; `NIGHT_ROOM` eb666fb69807473fa4624b86c0aff8a9.

## Content and third-party resources

Original packs contain 500 trivia questions, 200 Quips prompts, 100 scales, 150 Think Alike prompts, 400 team words, 532 Imposter words in 12 categories and 24 structured characters. Candidate license audits and reuse decisions are in THIRD_PARTY_NOTICES.md, docs/game-night-license-audit.json and the engine contracts. No new production dependencies or external runtime content services were added. Playwright-core is pinned for development verification.

## Test evidence

- Latest automated suite: **61 passed, zero failed**. Covers rules, scoring boundaries, malformed actions, projections, imported content, persistent room recovery, expiry and flags. Includes all 5,478 reachable classic Tic-Tac-Toe positions and seeded board/poker/Blackjack games.
- Type checking, production build and lint pass. Pre-existing Fast Refresh and bundle-size warnings remain.
- Real Worker checks cover all games, 16 phones plus TV, invitations, unauthorized actions, stale/duplicate moves, reconnect, async HTTP privacy, full solo trivia and real 30-second / five-second deadlines.
- Full multiplayer playthroughs verify exact party scoring, chip/card conservation, TV endings, rematch and reconnect for all additional games.
- Chromium phone (390px) and TV (1920px) checks cover all 15 surfaces, online play, same-device series, Ultimate routing/geometry, imported content privacy, revocable guest/TV links and discussion history.
- Existing Three Cities bank/solo/TV/H2H, Club suite and full 11-round Club H2H pass.
- A reachable seeded Ultimate draw replay exercises 68 legal moves, no winner or points, terminal state, read-only TV agreement and rematch. The draw fix and safe recovery of older persisted draws are tracked in PR #6; the script can verify any deployed version. Recovery preserves boards, scores, credentials and room expiry.
- Detailed commands, production results and evidence limits are in docs/GAME_NIGHT_QA.md.

## Git and deployments

- Repository baseline: d0436a2. All source changes are committed and pushed through ordinary PRs; no force pushes or protection bypasses.
- PR #4: first increment, merged as 2c34ceb9dbc9c4753177f8bd836cf5c334012f34. Tested production version 38630390-38d6-4aab-8a86-a92b22679564, deployment 51f89e9a-8e11-4cb0-9a69-9337ef6ac1e2.
- PR #5: all 15 games and complete shared platform, merged as 71bf7ab16bde909aa5162d4aa130b97f6255d477. Tested production version 67401f64-a5ad-4f81-8abe-12e329ba1c1e at 100%, deployment 88ae73eb-0f8b-465a-ba4e-3bcd430e0709.
- Production controlled 16-action p95: 33ms first increment, 42ms all-games increment; target under 500ms met.
- PR #6: terminal Ultimate global-draw correction, source 09fe2514f27650191d2c4d556e79d74393078d00, regression replay and final verification documentation.
- Deployment uses the established Cloudflare Workers Builds workflow on `main`. GitHub CI runs lint, unit/model tests, build, real Worker integration and phone/TV/invitation/discussion browser checks.

## Known limitations and operational next steps

No core implementation backlog remains. Physical iOS Safari/Android and family testing are not claimed; Chromium viewport checks are automated. A manual accessibility audit and independent content fact review remain optional follow-ups. The profanity guard is basic. Colour Clues scores final guesses after two clues. Optional CPU opponents are deferred; the required Blackjack dealer is implemented. Clearing browser storage loses that seat's reconnect credential.

For future changes, run the documented regression commands, deploy through normal CI, verify the live feature endpoint and gameplay, and disable a problematic game with its flag. Code rollback does not roll back Durable Object data.

## AI handoff and owner roadmap direction

The owner accepts device testing as non-blocking for future work; this does not claim physical-device tests occurred. Read [the handoff](docs/GAME_NIGHT_HANDOFF.md) and [post-release roadmap](docs/GAME_NIGHT_ROADMAP.md). Root AGENTS.md points incoming agents to these files. Performance/polish, content review, async convenience and optional CPU opponents are proposed follow-ups, not unfinished original-release tasks or scheduled commitments. The suggested next bounded implementation is lazy-loading the Game Night route after measuring the existing bundle.

Final PR #6 merged as 29a819300b33c72e6ff8733359a6b71d98aad023. Recorded final game deployment: version cf720cb0-772e-4ce6-ba05-089533150ffb, deployment dbc41ac6-e415-4956-9325-3092a1bc1084 at 100%. Its reachable 68-move Ultimate draw replay passed on production, including terminal state, TV agreement and rematch; merged-main CI passed. These are historical release references; inspect current Git and live state on resumption.

## Back to School (December 24, 2026)

A separate game at `/school`, requested by the owner. Subjects: Multiplication Madness, Name That State, Spelling Bee, Science Lab, Guess the Classmate, then report cards and awards.

- Code: `src/school/` (`engine.ts` rules and projections, `content.ts` banks, `Stage.tsx` TV view, `Teacher.tsx`, `Student.tsx`), `worker/schoolRoom.ts` (Durable Object `SchoolRoom`, additive migration v4). Five-letter codes keep it apart from four- and six-letter rooms. Lazy-loaded.
- The teacher's laptop is normally mirrored to the TV, so its screen is the TV view plus controls. Spelling words are spoken by the browser or sent to one chosen reader's phone, and are never drawn on the laptop.
- Each student is stored under their own key. Photos are separate keys served from unguessable URLs. Everything is deleted after six idle hours or by "Erase class".
- Together or own pace is set per subject (Spelling and Guess the Classmate are together only). Custom math (`question | number`) and spelling words can be pasted into the lesson plan.
- Tests: `npm test`, `npm run test:school:smoke` (32 sockets, whole day), `npm run test:school:browser` (laptop, TV, three phones). No physical-device testing was done.
- Next: replace the painted clouds in `public/school-art/cloud-1..4.jpg` with licensed photographs (Wikimedia rate-limited the build session), keeping the file names and adding credits; add the owner's math word problems.

## 25-player hosted rooms (December 25, 2026)

Requested by the owner: raise the player limit to 25 for every game outside Game Night.

- Flag Game and Three Cities TV rooms go from 8 to 25 (`MAX_ROOM_PLAYERS`), 0.5% Club from 10 to 25 (`MAX_CLUB_PLAYERS`). Head to Head stays at two phones, Back to School keeps its existing limit of 60, and the 15 Game Night games are unchanged. No storage, binding or migration changes.
- Each seat has its own color (`src/logic/playerColors.ts`). Above 10 players the TV and host screens use a wider, denser, multi-column layout (`src/logic/crowdLayout.ts`); smaller parties look as before.
- Tests: 77 unit tests, type checking, build and lint pass (existing Fast Refresh and bundle-size warnings remain). `npm run test:rooms:big` seats 25 simulated phones in each room type, refuses the 26th, reconnects a player to a full room and plays through to the results; it also runs in CI. The Three Cities, Club, Club Head to Head and Back to School smoke suites pass locally. In Chromium at 1920x1080 every full-room TV screen checked fits without scrolling; the host's controls can need a short scroll on a 1280x800 laptop. No physical-device testing was done.
- Next: none for this change; the roadmap's recommended task is unchanged.

## Imposter (December 25, 2026)

Requested by the owner: Cover Blown is renamed Imposter and extended.

- 3-25 players; 1-5 imposters or a surprise number; no word or a different word; no hint, category, or category plus first letter; 12 word categories; typed or out-loud clues; discussion timer; 1, 3 or 5 rounds. Settings are on the setup screen and in the lobby.
- Code: `src/gameNight/imposter.ts` (rules, projection), `imposterOptions.ts`, `imposterWords.ts` (original pairs), `ImposterGame.tsx`. The id stays `cover-blown`; no binding, migration or schema-version change, and rooms saved mid-game by the previous release keep playing.
- Moves can name the step they answer, so simultaneous answers in a full room are not rejected as stale. The clue check no longer confirms the secret word to an imposter who types it.
- Tests: 88 unit tests, type checking, build and lint pass (existing warnings remain). `npm run test:night:imposter` plays a 25-player room on two phones and a TV in Chromium and runs in CI. Integration, complete-game, browser and surface suites pass locally. No physical-device testing was done.
- Limitation: a full typed-clue room needs a short scroll on a 1080p TV during discussion. Next: verify on production after merge; the roadmap's recommended task is unchanged.

## Host-only screens (December 25, 2026)

Requested by the owner after playing Imposter with a laptop mirrored to a TV, which showed the host's secret word.

- All 15 Game Night games now lead with "Host on this screen": the creator has no seat or name, sees only the public TV view, and runs start, rounds, settings and rematches. Everyone plays on a phone. "Host and play on this device" (or solo) remains as the second choice; play-over-time challenges still seat the creator.
- Server-enforced in `worker/nightRoom.ts` (`role:'host'`, optional stored `hosting` flag; no schema, binding or migration change). Existing rooms are unaffected.
- Tests: 89 unit tests, type checking, build and lint pass. `npm run test:night:complete -- <url> --hosted` plays the games to the end and checks that the host's state equals the TV's at every step; `npm run test:night:host` checks the laptop screen in all 15 games. Both run in CI. No physical-device testing was done.
- Next: verify on production after merge; the roadmap's recommended task is unchanged.

## Back to School: clearer own-pace feedback (December 26, 2026)

Reported by the owner: a player with 7 × 10 = 70 typed in saw "Missed that one". Marking was correct; the message was about the previous question but sat above the next one.

- Own-pace feedback now names the answer it is about, for example "✗ Last one: 6 × 8 = 46" (`lastMark` in `src/school/engine.ts`). The correct answer stays hidden until grades, because classmates share the same questions. No server, scoring or storage change.
- Tests: 91 unit tests (every fact from 1 × 1 to 12 × 12 is checked against every whole number 0-150), type checking, build and lint pass (existing warnings remain). `npm run test:school:browser` passes locally and now checks the feedback on three simulated phones. No physical-device testing was done.
- Next: verify on production after merge; the roadmap's recommended task is unchanged.
