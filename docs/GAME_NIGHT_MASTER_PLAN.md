# Flourish Friends: Game Night — Codex implementation plan
Version 3.0 | 2026-12-21

## Scope and constraints
Build 15 original browser multiplayer games within the existing family website. No payments, ads, real-money wagering, copied assets or proprietary code. Preserve existing routes and infrastructure. Repository not yet verified; all architecture is conditional on audit.

## Phase 0 — Audit
Inspect repository, AGENTS.md, package manager, deployment configuration, existing auth, WebSockets, room storage, UI components and tests. Document actual paths and bindings. Audit production configuration read-only first; then use the release authorization below. Use existing Cloudflare tooling; preserve Wrangler if already configured. Establish baseline build/test results.

## Phase 1 — Shared platform
Add game registry, host lobby, QR join, optional TV view, phone controllers, room codes, reconnect tokens, per-role projections, server-side timers and action validation. Target 16 players plus display. Reuse existing room service; otherwise consider one Durable Object per room with WebSocket hibernation and persisted state. Use D1 only for persistent content/results and R2 only if durable family photos are needed; no drawing system. Store versioned state and deduplicate actions. Keep secret cards, roles and answers out of public payloads. Use original assets and accessible controls. Routes proposed: /games, /games/host, /games/join, /games/play/:roomCode, /games/tv/:roomCode, /games/admin.

## Play modes and invitations (required)
All 15 games support live phone-only and optional TV play, using the same authoritative room and rules. TV is a read-only public projection; phones display both public context and their own private information. Host may attach/detach a TV without restarting. Provide game-specific share links, native Web Share API with copy-link fallback, QR codes and room codes. A recipient opens the link, chooses a name and joins the intended game; host starts once minimum players are present. Use opaque expiring invite tokens, separate reconnect credentials and host permissions. No contact access or account requirement. Group invitations use one room link; two-player challenges reserve two seats. No automatic SMS sending. Allow invite revocation, room locking and rematch. Existing auth and sharing features should be reused.

Library metadata: human minimum/maximum, live TV, live phone, solo, same-device and asynchronous support, duration, category, feature flag. Show player counts without counting TV or spectators. Filter by Solo, Two Players, Group and All. Solo at launch: Buzzer Trivia practice and Blackjack automated dealer. Same-device pass-and-play: Tic-Tac-Toe, Ultimate Tic-Tac-Toe, Four in a Row; no shared-device secret games initially.

Phone-only layouts: trivia shows question and choices; Quips shows prompts and voting; Read My Mind shows clue and slider; Think Alike shows prompt and grouped reveal; Colour Clues shows zoomable grid; Spymaster shows word grid and team-specific captain view; Cover Blown shows private role and public clues/vote; card games show public table plus private hand; board games show full board. Provide typed clue/discussion flow for remote players; voice chat is not required. Host controls remain available on host phone. No secret state on TV or in other players’ payloads.

Asynchronous challenges: Who Is It?, Four in a Row, Tic-Tac-Toe and Ultimate Tic-Tac-Toe. Persist match state across browser closes; no mandatory live turn timer. Default expiry seven days of inactivity, configurable; show expiry, current turn, resume link, resign and rematch. Who Is It? uses structured yes/no attribute questions with server-derived truthful answers. Share link and in-app turn status suffice initially; push/email notifications and persistent inbox are optional future work. Other games remain live only (except solo practice). Do not require an open WebSocket to retain asynchronous state. Test reconnect after hibernation and expiry, concurrent moves, stale invitations and unauthorized joins.

CPU: defer opponent strategies until later. Add optional participant kind human/bot and a game-specific bot policy interface only if it fits existing architecture; no bot UI or paid AI dependency required for launch. Automated Blackjack dealer is mandatory rules logic, not an optional opponent. Future bots receive only legal player-visible state and submit normal validated actions. Never advertise unsupported CPU play.

## Phase 2 — Party games
| Game | Rules and scoring | UI and critical tests |
|---|---|---|
| Buzzer Trivia | 1–16; solo practice or 10 questions; correct 100 plus up to 50 speed points in all-answer mode; buzzer correct 100, wrong -25, reopen to remaining players | Buzzer, choices, timer; concurrent buzzes and late answers |
| Quips | 3–12; 3 rounds; two authors per prompt, nonauthors vote; 100/vote, 200 unanimous bonus with >=2 voters | Anonymous text and voting; odd counts, ties, no self-votes |
| Read My Mind | 2–12; 6 rounds; hidden 0–100 target, clue, slider; distance <=5/10/20/30 earns 4/3/2/1; giver gets floor average | Private target, reveal; boundaries and role rotation |
| Think Alike | 3–16; 10 rounds or first to 8; largest matching groups of >=2 score 1, tied largest groups score equally | Text, host merge, group reveal; normalization and ties |
| Colour Clues | 3–10; 16x16 grid, two clues and guesses; Chebyshev distance 0/1/2 earns 3/2/1; giver 1 per guess within 1 | Zoomable grid and private target; boundaries and secrecy |
| Spymaster | 4–12; 25 words, 9/8 team words, 7 neutral, 1 trap; clue number+1 guesses; wrong ends turn, trap loses, all own words wins | Team grid, private captain key; role isolation and turn rules |
| Cover Blown | 4–12; 5 rounds; one undercover player lacks word; clues, vote, one runoff then escape; correct voters 2, escape 3, caught but correct word guess 2 | Secret roles, voting; ties and role leakage |

## Phase 3 — Cards and two-player games
| Game | Rules and scoring | UI and critical tests |
|---|---|---|
| Poker | 2–8; Texas Hold’em, 1000 virtual chips, 52 cards, four betting streets, side pots, split pots, blinds, all-in; 10 hands or one survivor; highest chips wins | Private hole cards, public board, pot; hand rankings, side pots, chip conservation |
| Blackjack | 1–8; 1000 virtual chips, 10 hands, hit/stand/double/one split; dealer stands soft 17; natural 3:2, wins 1:1, push returns stake | Dealer/player hands; aces, splits, payouts |
| Cheat | 3–10; standard deck distributed, rank cycles A–K, claim 1–4 face-down cards, 5s challenge; liar or wrong challenger collects pile; empty hand after challenge wins | Hand and challenge button; concurrent challenges, final-card window |
| Bust or Stay | 3–16; four copies each 1–12; draw or bank, duplicate busts unbanked points; seven unique banks sum+15; round-end highest >=200 wins | Draw/stay, risk, scores; deck exhaustion and ties |
| Who Is It? | 2; 24 characters, yes/no attribute questions or final guess; wrong final guess loses round; first to 2 wins | Character grid and private identity; attributes and secrecy |
| Four in a Row | 2; 7x6 gravity grid; four connected wins; full grid draws; alternate starter; first to 2 wins | Interactive grid; all win directions and illegal moves |
| Tic-Tac-Toe | 2; 3x3 board, alternating X/O, three in a row wins, full board draws; best of 1/3/5 decisive rounds, alternate starter | Tap grid, winning line, rematch; all win lines, draws, illegal moves |
| Ultimate Tic-Tac-Toe | 2; nine 3x3 boards; first move anywhere; cell index sends opponent to corresponding board; won or drawn boards close; if destination closed, play anywhere open; three claimed boards in a line wins; all closed without winner draws | Highlight legal boards and cells, local/global wins, zoom or responsive board; forced routing, closed-board fallback, local draws, global wins and illegal moves |

Before coding each card game, define exact original deck manifest, action resolution order, timeout and exhaustion rules, tie policy and fixtures. Poker must implement standard complete betting rules, including short all-ins and odd chips. No real money or purchasable chips.

## Phase 4 — QA and release
Unit test pure game reducers, scoring, seeded shuffles, state projections and invalid actions. Integration test WebSockets, reconnect, persistence, timer recovery, room isolation and duplicate actions. Browser tests: iOS Safari, Android Chrome, desktop, TV display; test 16 simulated clients plus display. Use existing CI; run lint/typecheck/build and baseline regression tests. Target p95 action-to-update <500ms in controlled test; no secret leakage; reconnect within 5s under stable network. Use staging with isolated bindings and feature flags per game. Run automated and available real-device checks, fix issues, then deploy verified increments under the release authorization below. Record any manual checks still outstanding. Roll back by disabling flags or restoring prior compatible deployment; do not assume rollback restores data.

## Content and privacy
Original reviewed packs: 500 trivia questions, 200 Quips prompts, 100 scales, 150 Think Alike questions, 400 team words, 200 secret words, 24 characters. Start with smaller fixtures. Host-only editing/import. Family-friendly default. Expiring room codes, rate limits, scoped tokens, origin checks, no unnecessary child data. Default room expiry 24h inactivity, No private payload logging.

## Codex operating instructions
Implement one phase at a time in reviewable commits. Record the audit and proposed file changes in the repository, then continue without waiting. Preserve existing functionality; do not create paid resources or change DNS without approval. Each game requires instructions, settings, controller, TV view, rules, tests and feature flag. Report changed files, tests run, failures, assumptions and remaining work. Game names are working labels; use original branding before release. The rules are proposed originals, not verified PartyRoom rules.

## Release gates and order
Audit first, then shared platform and invitations. Build Tic-Tac-Toe and Buzzer Trivia as vertical slices in both TV and phone modes. Next finish Four in a Row, Ultimate Tic-Tac-Toe and Who Is It?, including async challenges; then remaining party games; then card games. Verify each game on both display modes and test invitation links from messaging apps, host-as-player, private state, phone-only remote play, and switching games without rejoining. Production deployment is authorized subject to the release gates below. Removed scope: Doodle Telephone and both Property Deal variants. No CPU opponents required at launch.


## Autonomous execution and release authorization (supersedes prior plans)
The owner authorizes implementation, commits, pushes to the correct GitHub repository, normal CI/CD and production deployment of this scope using existing credentials and infrastructure. Do not wait for routine approval after audit, commits, pushes or successful release gates. Respect repository protections and required checks; never bypass security controls or force-push. Use existing deployment workflow, avoid unrelated changes, preserve user data and secrets, and do not purchase services or change DNS. If a genuinely necessary permission, destructive migration, unexpected cost or unavailable credential blocks work, document it and continue independent tasks. Never claim deployment succeeded without verification.
Work until all 15 games meet the acceptance criteria or a genuine blocker prevents further progress. Use available supported context compaction, session continuation, subagents and task tracking where available; do not bypass usage limits. Keep docs/GAME_NIGHT_PROGRESS.md updated with completed work, next task, decisions, test commands/results, commits and deployment status so a fresh session can resume. Commit coherent increments. Do not stop after planning or the first game. If a session limit forces a stop, leave an exact continuation checkpoint. Do not promise unattended continuation if the environment cannot provide it.
Run existing CI, lint, typecheck, build, game unit tests, integration and browser tests before release. Deploy passing increments through the established workflow; verify production URL, join links, TV and phone modes, secret-state isolation and existing site smoke tests. Roll back or disable affected flags if regressions occur. Report actual commit IDs, deployment URLs, tests and remaining limitations. Manual family testing may follow release; do not claim it occurred. 

## Open-source reuse and token efficiency
Inspect existing code first; use small compatible libraries or extract licensed pure logic rather than replacing the existing Cloudflare backend. Candidate sources (not audited; verify existence, exact license, maintenance, dependencies and runtime compatibility before use):
- DiceBear: https://github.com/dicebear/dicebear — generate 24 distinct characters with structured attributes and locally stored licensed SVGs; ensure visual attributes match question answers.
- Ultimate TTT: https://github.com/ultimate-ttt/ultimate-ttt — board logic reference; verify license before copying.
- Four in a Row: https://github.com/kenrick95/c4 and https://github.com/caleb531/connect-four — core rules and tests.
- PokerSolver: https://github.com/goldfire/pokersolver — hand evaluation, not full betting engine.
- TypeDeck: https://github.com/mitch-b/typedeck — evaluate shared card operations.
- Playing card art: https://github.com/AustinGabriel/Public-Domain-and-CC0-Playing-Cards — verify individual asset provenance.
- Spymaster: https://github.com/PaoloConteDev/OpenCodenames — evaluate word grid and rules.
- Cover Blown: https://github.com/arsterliu/imposter-game-generator and https://github.com/tannerkrewson/spyfall — evaluate role and clue flows; adapt to our specified rules.
- UI references: https://github.com/zapulam/ClueCrew and https://github.com/codefoxut/revelry — do not copy unlicensed material.
- Engine reference: https://github.com/boardgameio/boardgame.io — do not replace existing multiplayer backend.
- Trivia: https://opentdb.com/api_config.php — verify CC BY-SA obligations, attribution and content accuracy; isolate licensed content.
- Assets: https://kenney.nl/assets — verify pack license; local sound and UI assets.
Prefer permissive licenses, pin versions and source commits, document attribution in THIRD_PARTY_NOTICES.md. No unlicensed code or assets. Write tiny rules directly when simpler than adding dependencies. Reuse shared card, grid, voting, timer and scoring components. Use original branding and reviewed family-friendly content. Avoid paid AI and external runtime asset dependencies.
