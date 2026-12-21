# Game Night room service

Existing Flag Game/Three Cities/0.5% Club routes, Durable Objects and migrations are preserved. `NightRoom` adds one SQLite-backed Durable Object per six-letter code, on the same Cloudflare Worker. Six-letter codes cannot collide with the older four-letter namespace. Migration `v3` adds only the new class and does not delete existing data.

## Endpoints

- `GET /api/night/games`: `{enabled: string[]}`. `NIGHT_DISABLED_GAMES` is a comma-separated list of game IDs; `*` disables all Game Night games. Existing games are unaffected. Changing the variable through the established Worker deployment workflow disables creation, new connections and moves. It preserves room storage.
- `POST /api/night/rooms`: `{game,name,async?,settings?}`. Returns `{roomCode,hostKey,inviteToken,playerId,reconnectToken}`. Store credentials only on the creating device. Responses are private and must not be logged or shared. Settings supported by adapters: `bestOf:1|3|5` for Tic-Tac-Toe, `buzzer:boolean` for trivia. The first player is also host.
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
{"type":"state","snapshot":{"roomCode":"ABCDEF","game":"tic-tac-toe","status":"playing","players":[{"id":"...","name":"Alex","kind":"human","score":0,"connected":true}],"revision":3,"expiresAt":0,"locked":false,"asynchronous":false,"serverNow":0,"gameState":{}},"you":{"playerId":"...","host":true,"reconnectToken":"...","inviteToken":"host-only"}}
```

`gameState` is the explicit allow-list projection from the game's engine. A player sees only their permitted private fields. TV `you` is null. `inviteToken` exists only on the host's `you`. `hostKey` is returned only by room creation. Errors are `{type:'error',message:string}`.

Commands:

```json
{"type":"action","id":"unique-action-id","revision":3,"action":{"type":"place","cell":0}}
{"type":"start","id":"unique-id","hostKey":"..."}
{"type":"rematch","id":"unique-id","hostKey":"..."}
{"type":"lock","id":"unique-id","hostKey":"..."}
{"type":"revoke","id":"unique-id","hostKey":"..."}
{"type":"set-game","id":"unique-id","hostKey":"...","game":"four-in-a-row","async":true,"settings":{}}
```

The room remembers the latest 256 action identifiers scoped to the authenticated player. Repeated identifiers return state without applying twice. Actions require the current revision; stale/illegal/concurrent losing moves fail without mutating game state. Host commands require both the host seat and host key. Round `next` actions also require `hostKey` on the action message. Board `next-round` actions may be submitted by either player. Host `set-game` works in lobby or after completion and retains authenticated seats; it rejects a new game's lower player cap. It does not interrupt a running game.

## Persistence and clocks

Storage key `room` contains schema version 1 state, including secrets. Nothing in this record is directly serialized to clients. Durable Object construction blocks until loading completes. Every accepted mutation persists before broadcast. No private payload logging is performed.

Live rooms expire after 24 hours without player activity. Async board matches expire after seven days without player activity. Display connections do not prolong retention. The stored expiry is visible in snapshots. Expiry alarms close sockets and delete room credentials/state. Rooms are not user accounts, and there is no persistent inbox or notification service.

Alarms schedule only the next engine deadline or room expiry, with no periodic idle polling. Trivia and party phase timeouts and Cheat's five-second window recover from persisted state after hibernation. Async boards have no turn timer. Random targets, identities and deck shuffles originate on the Worker; clients cannot supply hidden information or clocks.

## Verification

`node --test worker/nightRoom.test.mjs` checks storage re-instantiation, timer recovery, async retention, expiry deletion, public/private projections, invalid game identifiers, feature flags, authenticated seats and host game switching. It bundles the tested Worker using the esbuild dependency already present in the Vite/Wrangler toolchain. `node scripts/nightSmokeTest.mjs` exercises real local Worker WebSockets and multi-client rooms. Neither test claims to simulate a Cloudflare region outage or real mobile device behavior.
