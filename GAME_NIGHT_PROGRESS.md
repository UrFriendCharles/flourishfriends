# Flourish Friends Game Night progress

## Current status
All15game engines and required play modes are implemented. First production increment (BuzzerTrivia,Tic-Tac-Toe) deployed and verified. Second increment enabling the other13games is ready for CI/production deployment. No game is called production-complete until final live verification.

## Infrastructure / preservation
- Repository https://github.com/UrFriendCharles/flourishfriends; baseline d0436a2.
- Existing React/TypeScript/Vite/npm, QR renderer, Cloudflare Worker flag-quiz and GameRoom/ClubRoom retained.
- New NightRoom additive migrationv3; six-letter codes separate from legacy four-letter space. Existing bindings and routes preserved; no DNS changes or purchases.
- Server-authoritative pure reducers, allowlist private projections, scoped reconnect/host credentials, expiring/revocable invitations, lock, revision validation and deduplication.
- Exact persisted alarms; live24h inactivity, async default7days configurable1–30. Versioned state fails closed on unknown schema.
- Server flag NIGHT_DISABLED_GAMES supports CSV IDs or*; second release sets empty to enable all15.
- Host content JSON import/editor validates atomically; future packs and answers never enter guest/TV projections.

## Game status
|Game|Rules/tests|Phone/TV|Additional modes|Production|
|---|---|---|---|---|
|Buzzer Trivia|Pass|Pass|Solo|Live verified|
|Quips|Pass|Pass|Remote|Release pending|
|Read My Mind|Pass|Pass|Remote|Release pending|
|Think Alike|Pass|Pass|Host merging|Release pending|
|Colour Clues|Pass|Pass|Remote|Release pending|
|Spymaster|Pass|Pass|Private captain key|Release pending|
|Cover Blown|Pass|Pass|Private role|Release pending|
|Poker|Pass|Pass|Side/split pots|Release pending|
|Blackjack|Pass|Pass|Solo automated dealer|Release pending|
|Cheat|Pass|Pass|Server5s challenge|Release pending|
|Bust or Stay|Pass|Pass|Remote|Release pending|
|Who Is It?|Pass|Pass|Async|Release pending|
|Four in a Row|Pass|Pass|Async/same device|Release pending|
|Tic-Tac-Toe|Pass|Pass|Async/same device|Live verified|
|Ultimate Tic-Tac-Toe|Pass|Pass|Async/same device|Release pending|

## Content and resources
Original packs:500trivia,200Quips,100scales,150Think,400team words,200secret words,24structured characters. Candidate audits and reuse decisions in THIRD_PARTY_NOTICES.md, docs/game-night-license-audit.json and engine contracts. No external game backend or runtime asset dependency. Existing QR library reused; no new production dependency. Playwright-core pinned for development tests.

## Test evidence
- Latest npm test:56passed,0failed. Includes exhaustive5478classicTTT positions, seeded board/poker/Blackjack games, scoring boundaries, private projections, hibernation/expiry, imported content validation/privacy.
- npm run build/typecheck:passed. npm run lint:passed with pre-existing FastRefresh warnings. Existing >500kB client bundle warning remains.
- All15real Worker starts and private TV projections,16phones+TV, full soloTrivia and authoritative30s/5s timers passed.
- Other13games full socket playthroughs+exact scoring/conservation+TV/rematch/reconnect passed.
- Mobile390/TV1920 Chromium: firstslice online flows, all15surfaces, localboards/routing/reload/geometry passed. Host-import privacy and14day async UI passed. Winning cells and reduced motion checked.
- Existing ThreeCities bank/solo/TV/H2H, Club suite and full11round ClubH2H passed.
- Details and limitations: docs/GAME_NIGHT_QA.md.

## Git and deployment
- ae1f92a audit/masterplan;6fc4a37 boards/resourceaudit;95bc851 roomplatform;8b5edba cards;ab100cd boardmodels;7f1fac5 statevalidation; b888c80party;28bc797UI;1dec585trivia;0612962contentintegration.
- PR4 merged as2c34ceb9dbc9c4753177f8bd836cf5c334012f34 after successful GitHub+Cloudflare checks.
- First live deployment51f89e9a-8e11-4cb0-9a69-9337ef6ac1e2, version38630390-38d6-4aab-8a86-a92b22679564,100%.
- Live https://flourishfriends.com/games verified with production smoke and browser scripts. Production16action p95=33ms; full enabled gameplay/timer/reconnect/invite checks pass.
- Followup c5a6bf3 expiry/contentimports;2ab3130fullQA;fd54d76hostUI/victorypolish. Current branch feat/game-night.

## Exact next steps
1. Commit all-games feature flag and final QA updates; push and open second PR.
2. Wait for GitHub unit/build/integration/browser and Cloudflare checks; fix failures.
3. Merge normally, verify new deployed version and all15enabled.
4. Run production smoke/surfaces/complete games with configured network proxy; verify original homepage and legacy routes.
5. Record final commits/version/results and mark production checklist; leave clean tracked workspace.

## Known limitations
Physical iOS Safari/Android and family testing not claimed; Chromium viewport checks completed. Profanity guard is basic. ColourClues scores final guesses after two clues (first guess used to guide second clue). No optional CPU opponents. Bundle-size/FastRefresh warnings predate release; no failing checks. Clearing browser storage loses reconnect credential for that seat. See operations document for flag rollback; code rollback does not roll back room data.
