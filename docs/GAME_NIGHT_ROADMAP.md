# Post-release Game Night roadmap

The 15-game release is shipped. This is an ordered set of proposed follow-ups, not a claim that implementation is underway or that dates have been promised. Update status/evidence as items are selected and completed.

**Owner direction:** device testing is fine and is not a blocker for continuing. Do not repeat it as the first phase. Investigate a specific device bug if one is reported; do not claim physical testing that did not occur.

| Order | Workstream | Status | Completion evidence |
|---|---|---|---|
| Done | Back to School (`/school`) | Implemented December 24, 2026; own-pace feedback clarified December 26 | See GAME_NIGHT_PROGRESS.md |
| Done | 25-player rooms for Flag Game, Three Cities and 0.5% Club | Implemented December 25, 2026 | See GAME_NIGHT_PROGRESS.md |
| Done | Imposter (renamed and extended Cover Blown) | Implemented December 25, 2026 | See GAME_NIGHT_PROGRESS.md |
| Done | Host-only screens for all Game Night games | Implemented December 25, 2026 | See GAME_NIGHT_PROGRESS.md |
| 1 | Performance and interface polish | Proposed; recommended next | Measured improvements, preserved routes and passing relevant regressions |
| 2 | Content quality and themed packs | Proposed | Reviewed facts, licensing/provenance, family suitability and pack validation tests |
| 3 | Async challenge convenience | Proposed | Persistent resume/turn experience, expiry/privacy tests and a clear identity model |
| 4 | CPU opponents | Optional, deferred | Legal player-visible strategies, normal validated actions and game-specific tests |
| Ongoing | Reliability, reported bugs and accessibility improvements | As needed | Reproduction, bounded fix and appropriate regression checks |

## 1. Performance and polish: suggested first task

The release retained an existing large-client-bundle warning. Start with route-level lazy loading of Game Night (`src/App.tsx` / `src/gameNight/NightApp.tsx`) rather than a framework rewrite.

1. Inspect current imports and production bundle output; record baseline raw/gzip sizes and which chunks the homepage loads.
2. Add a small accessible loading state and split the Game Night route while preserving deep links, refreshes and legacy navigation.
3. Confirm the legacy homepage avoids eagerly loading the Game Night interface. Measure the resulting chunks; do not claim speed gains from size alone.
4. Run type checking, build, lint, the relevant browser flows and legacy checks. Update the checkpoint with results and deploy only through normal checks.

Follow with family-feedback-driven control, sound, animation and readability improvements. Avoid a speculative redesign or new dependencies without a concrete benefit.

## 2. Content quality

The required original bank counts are already present. Do not label them missing or regenerate them unnecessarily.

- Independently review factual trivia and fix ambiguous wording or answers with recorded sources.
- Add optional themed packs through the existing validated import system.
- Improve family-language handling proportionately; the current guard is basic.
- Record licenses and attribution before importing external wording, art or audio. Open Trivia DB obligations still need evaluation before any import; no content was imported from it in the release.

Acceptance: unique prompts, valid choices/answers, correct scoring, reviewed family suitability, source/license records and unchanged hidden-state protection. Do not upload private family data to external services without authorization.

## 3. Asynchronous convenience

Async play, share/resume links, expiry, resign and rematch already exist for all four board games. Candidate additions are a challenge inbox, clearer current-turn status and optional reminders.

First inspect the existing anonymous credential/storage model. Define how a persistent inbox works across devices before introducing accounts or new storage services. Notification delivery is optional and requires the user's chosen channels and consent; documentation is not permission to send messages or purchase a service.

Acceptance: room isolation, credential scope, expiry, revocation, simultaneous moves and reconnect remain correct; expired challenges are handled clearly; no secret state appears in reminder content.

## 4. CPU opponents

CPU play is optional and has not been advertised. The Blackjack dealer is already required rules logic, not missing CPU work.

Start with Tic-Tac-Toe or Four in a Row if selected. Policies receive only the same projected state/legal actions available to a human and submit ordinary server-validated actions. Keep strategy outside reducers and the room protocol; preserve human-only multiplayer and score conservation. Do not add a paid AI dependency.

Acceptance: legal moves, termination, secrecy, deterministic fixtures where practical, honest UI labels and a feature flag. Poker/social deduction strategies should not delay simpler approved improvements.

## Handoff discipline

Keep [GAME_NIGHT_HANDOFF.md](GAME_NIGHT_HANDOFF.md) as the entry point and [GAME_NIGHT_PROGRESS.md](../GAME_NIGHT_PROGRESS.md) as the executed-work record. For each selected item record: scope, status, files, tests/results, commit/PR, deployment verification, known issues and the next exact task. Recommendations become completed work only after implementation and verification.
