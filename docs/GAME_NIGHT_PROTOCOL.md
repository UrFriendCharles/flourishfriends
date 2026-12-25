# Game Night room service

Existing Flag Game/Three Cities/0.5% Club routes, Durable Objects and migrations are preserved. `NightRoom` adds one SQLite-backed Durable Object per six-letter code, on the same Cloudflare Worker. Six-letter codes cannot collide with the older four-letter namespace. Migration `v3` adds only the new class and does not delete existing data.

## Endpoints

- `GET /api/night/games`: `{enabled: string[]}`. `NIGHT_DISABLED_GAMES` is a comma-separated list of game IDs; `*` disables all Game Night games. Existing games are unaffected. Changing the variable through the established Worker deployment workflow disables creation, new connections and moves. It preserves room storage.
- `POST /api/night/rooms`: `{game,name,async?,settings?}`. Returns `{roomCode,hostKey,inviteToken,playerId,reconnectToken}`. Store credentials only on the creating device. Responses are private and must not be logged or shared. Settings supported by adapters: `bestOf:1|3|5` for Tic-Tac-Toe, `buzzer:boolean` for trivia, and `imposter` for Imposter (id `cover-blown`; see below). The first player is also host.
- `GET /api/night/rooms/:code`: public existence/game/count/status/expiry information.
- `GET /api/night/rooms/:code/state`: authenticated asynchronous resume snapshot, using `X-Player-Id` and `X-Reconnect-Token`. No open WebSocket is required to retain the room.
- `WS /ws/night/:code`: state updates and commands. Browser-origin requests must match the Worker request origin. Six-letter codes are normalized uppercase.

Room allocations are limited to 20 per minute per Cloudflare-reported client address using the reserved allocation Durable Object. Room messages and connections have separate limits. These are lightweight in-memory burst limits, not a durable abuse ledger. The state machine caps players by game and connections at 48. Messages are bounded to 16KiB.

## WebSocket contract

`hello` authenticates a connection:

```json
{"type":"hello","role":"player","name":"Alex","inviteToken":"from-link"}
{"type":"hello","role":"player","playerId":"stored-id","reconnectToken":"stored-private-token"}
{"type":"hello","role":"display"}
```

A new player may join with the room code alone, for in-person TV joining. When a link carries an invite token, that token must match; revoked links fail. Locking rejects all new seats. Existing players may reconnect after the game starts or room locks. Public player IDs grant no authority. Reconnect, invitation and host credentials are separate random values. A display cannot submit actions and never sees private state.

Successful hellos and state transitions send:

```json
{"type":"state","snapshot":{"roomCode":"ABCDEF","game":"tic-tac-toe","status":"playing","players":[{"id":"...","name":"Alex","kind":"human","score":0,"connected":true}],"revision":3,"expiresAt":0,"locked":false,"asynchronous":false,"serverNow":0,"gameState":{}},"you":{"playerId":"...","host":true,"reconnectToken":"...","inviteToken":"current-share-token"}}
```

`gameState` is the explicit allow-list projection from the game's engine. A player sees only their permitted private fields. TV `you` is null. `you.inviteToken` is available to authenticated players; public `snapshot.invitation` contains the same deliberately shareable join capability for TV QR codes. `hostKey` is returned only by room creation. Errors are `{type:'error',message:string}`.

Commands:

```json
{"type":"action","id":"unique-action-id","revision":3,"action":{"type":"place","cell":0}}
{"type":"start","id":"unique-id","hostKey":"..."}
{"type":"rematch","id":"unique-id","hostKey":"..."}
{"type":"lock","id":"unique-id","hostKey":"..."}
{"type":"revoke","id":"unique-id","hostKey":"..."}
{"type":"set-game","id":"unique-id","hostKey":"...","game":"four-in-a-row","async":true,"settings":{}}
```

The room remembers the latest 256 action identifiers scoped to the authenticated player. Repeated identifiers return state without applying twice. Actions require the current revision (Imposter actions may instead echo `gameState.imposter.stage`, so a full room can answer the same step together); stale/illegal/concurrent losing moves fail without mutating game state. Host commands require both the host seat and host key. Round `next` actions also require `hostKey` on the action message. Board `next-round` actions may be submitted by either player. Host `set-game` works in lobby or after completion and retains authenticated seats; it rejects a new game's lower player cap. It does not interrupt a running game.

## Persistence and clocks

Storage key `room` contains schema version 1 state, including secrets. Nothing in this record is directly serialized to clients. Durable Object construction blocks until loading completes. Every accepted mutation persists before broadcast. No private payload logging is performed.

Live rooms expire after 24 hours without player activity. Async board matches expire after seven days without player activity. Display connections do not prolong retention. The stored expiry is visible in snapshots. Expiry alarms close sockets and delete room credentials/state. Rooms are not user accounts, and there is no persistent inbox or notification service.

Alarms schedule only the next engine deadline or room expiry, with no periodic idle polling. Trivia and party phase timeouts and Cheat's five-second window recover from persisted state after hibernation. Async boards have no turn timer. Random targets, identities and deck shuffles originate on the Worker; clients cannot supply hidden information or clocks.

## Verification

`node --test worker/nightRoom.test.mjs` checks storage re-instantiation, timer recovery, async retention, expiry deletion, public/private projections, invalid game identifiers, feature flags, authenticated seats and host game switching. It bundles the tested Worker using the esbuild dependency already present in the Vite/Wrangler toolchain. `node scripts/nightSmokeTest.mjs` exercises real local Worker WebSockets and multi-client rooms. Neither test claims to simulate a Cloudflare region outage or real mobile device behavior.

## Configurable challenge lifetime

For asynchronous board rooms, creation or a host's `set-game` may supply
`settings.expiryDays` as an integer from 1 through 30. The default is seven.
Live rooms always expire after one day. Snapshots expose `expiryDays` and
`expiresAt`; these values persist through hibernation. Invalid values reject
before changing the room. Existing version-one rooms without the setting use
the default.

## Host content editor and JSON imports

Party room creation and host `set-game` settings may include `content`, a JSON
object containing any of these optional replacement packs:

- `trivia`: 10–500 objects with `prompt`, four distinct `choices`, and numeric
  `correct` index 0–3.
- `quips`: 12–200 prompts.
- `scales`: 6–100 scale labels.
- `thinkAlike`: 10–150 prompts.
- `teamWords`: 25–400 lowercase single words.
- `secretWords`: 5–200 lowercase single words.

All strings must be nonempty, at most 160 characters, and pass the same basic
family-language check as player submissions. Word packs use 2–24 ASCII letters;
case-insensitive duplicate entries are rejected. Imports are bounded to 256KiB
at the API/WebSocket layer. The text guard is a basic filter, not a guarantee
that user-authored content is suitable; hosts should review their own packs.

In the lobby or after a match, the host may send
`{type:'set-content', id, hostKey, content}`. The object replaces all custom
pack overrides; `{}` or `null` restores the built-in packs. Guest credentials
cannot edit even if they know a host key, and edits during active play are
rejected. Invalid imports leave the room unchanged.

Only `you.content` for the authenticated host in lobby/ended contains the
editable overrides. The complete pack and answer keys never occur in public
snapshots, TV projections, other players' payloads, or active-play host
projections. The chosen question and its answer choices appear during play as
normal, with its answer index revealed only after answering closes.

Every authenticated player receives the current `you.inviteToken`, so both
hosts and guests can generate revocable invitation links. Revocation refreshes
this private field for connected players and invalidates prior generated links.
Snapshots also expose `invitation: {token, expiresAt}` as a deliberately shareable join capability so TV QR codes work. This capability is separate from private host permissions and reconnect credentials; TV still cannot play or control the room. All generated links include the token and refresh after revocation. Typed room-code joins remain
an intentional separate in-person entry path; they do not grant host controls.

## Remote discussion

Authenticated players may send `{type:'chat', id, text}` in any game or lobby.
Text is trimmed, requires 1–160 characters, and uses the shared basic family
language filter. Discussion is capped at 30 messages and 30 sends per player
per minute. `snapshot.chat` contains `{id, playerId, name, text, at}` messages
for all phones and the read-only TV display. Display and unauthenticated
connections cannot post.

Accepted chat is persisted, deduplicated by player/action identifier, and
updates room activity. It deliberately does not increment the game revision,
so a discussion message does not invalidate an otherwise current move. Older
version-one rooms without a chat field read as an empty history. Messages are
not logged and expire with their room; players should avoid posting sensitive
information in this shared discussion.

## Imposter settings

Imposter keeps the original id `cover-blown` so saved rooms and `NIGHT_DISABLED_GAMES` still work. Settings are public to the room:
`{imposters:1-5|'random', word:'none'|'similar', hint:'none'|'category'|'letter', category:'mix'|<category id>, clues:'typed'|'aloud', discussion:0|1|2|3|5, rounds:1|3|5}`.
Omitted keys use the defaults in `src/gameNight/imposterOptions.ts`. The host changes them in the lobby or between games with
`{type:'set-imposter', id, hostKey, imposter}`. Imposters are capped below half the room.

- Phases: `write`, optional `discuss`, `vote` (one `runoff`), `guess`, `reveal`. Host `next` also skips an out-loud speaker or ends discussion; the speaker sends `done`.
- Votes send `targets` (up to `imposter.picks` player ids). As many top-voted players are accused as there really are imposters.
- With `word:'similar'`, `you.role` is null for everyone until caught or revealed. With `random`, `imposter.count` is null until the reveal. Points are awarded only at the reveal so scores cannot expose an escapee.

## Hosting without playing

`POST /api/night/rooms` with `hosting:true` creates a room with no seats and returns `{roomCode,hostKey,inviteToken,hosting:true}`. The creator connects with
`{type:'hello',role:'host',hostKey}` and receives the same public projection as a TV display plus host metadata, never a player's `gameState.you`. It can run every host
command and the `next`, `next-round` and `merge` actions, but cannot take a turn, vote or chat. Asynchronous challenges require a playing creator. Rooms without the stored `hosting` flag behave as before.
