# Board rules

`boards.ts` is original dependency-free TypeScript shared by browser and Worker. It does not replace any room backend. `moveBoardGame` clones state, validates turn and move legality, and throws without changing the input on rejection. The authoritative room must authenticate a seat before calling it. `projectBoardGame` removes both secret identities and adds only the requesting player's identity. TV callers omit the seat.

The registry should use the slugs `tic-tac-toe`, `ultimate-tic-tac-toe`, `four-in-a-row`, and `who-is-it`. Four in a Row actions use the column index, not the landing cell index. All boards use row-major cells. Ultimate actions include board index and cell index.

Who Is It character metadata has 24 unique combinations of hair, glasses, hat and shirt; artwork must render those exact attributes for truthful questions. The room must choose two private uniformly random IDs when creating each round, passing `randomBoardIdentities()` as creation options and the fourth argument to `moveBoardGame` when advancing rounds. Creation and next-round throw when no fresh identities are supplied; client action data cannot set them. Character names and attributes are original, with no third-party assets.

MIT candidate engines `kenrick95/c4`, `caleb531/connect-four`, and `ultimate-ttt/ultimate-ttt` were considered using the repository's license audit. These rules are small enough that original pure reducers avoid extra UI/backend dependencies and make authoritative move validation easier to test. No source was copied. DiceBear core is MIT but each style requires its own asset license review; original attribute-based portraits keep the visible attributes aligned with the structured answers without importing third-party styles.

Validation: `node --experimental-strip-types --test src/gameNight/boards.test.mjs`; nine tests cover all classic win lines, draws and decisive series, illegal turns, Four in a Row gravity and all directions, full columns, Ultimate forced routing/closed-board fallback/local draw/global victory, and private identity projection/truthful answers. `npx tsc -b` passed at implementation time. Persistence, socket authentication, expiry, reconnect and concurrent move serialization belong to the authoritative room integration tests.

Additional model validation: twelve tests now include 360 seeded complete grid games compared after each move against an independent geometric winner/routing model, 138 Four in a Row winning-segment/player combinations, and 120 seeded Who Is It question sequences that preserve the true identity in the candidate set. These random tests use a fixed LCG seed, so failures are reproducible.

Exhaustive validation also visits all 5,478 reachable classic Tic-Tac-Toe positions and verifies 958 terminal positions against the independent geometry oracle. Total board unit/model tests: 13 passing.

Browser validation: `node scripts/nightBoardsBrowserTest.mjs` passes at 390×844 and 1920×1080 in system Chromium. It plays complete local Tic-Tac-Toe and Four in a Row series, verifies alternating starters, Ultimate forced-board controls and disabled illegal cells, visible turn labels, reload persistence, no horizontal overflow and no runtime errors. Screenshots: `artifacts/night-boards-390.png` and `artifacts/night-boards-1920.png`. Real iOS/Android devices are not claimed by these headless desktop Chromium checks.

Layout regression gate: browser checks also assert the Ultimate grid's bounding box fits inside the game panel, all nine local-board boxes fit within the grid, and the turn hint starts below the full grid. Latest mobile screenshot was visually inspected after the CSS fix; all nine boards, legal-board highlighting and turn hint fit cleanly without overlap.

Ultimate is a single game: closing every local board without a global winner ends in a draw, with no score awarded. Classic Tic-Tac-Toe series and Four in a Row matches continue after drawn rounds. Ultimate players can start a rematch after the terminal draw.
