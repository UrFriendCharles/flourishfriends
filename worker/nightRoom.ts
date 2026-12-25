import { recoverBoardGame, type BoardState } from '../src/gameNight/boards';
import { createNightGame, actNightGame, projectNightGame, nightGameFinished, nightGameScores, tickNightGame, nightDeadline, validateNightSettings, sameNightStep } from './nightEngine';
import { DEFAULT_IMPOSTER_OPTIONS } from '../src/gameNight/imposterOptions';
import type { Env } from './index';
import { sanitizePartyText } from '../src/gameNight/party';

export const NIGHT_GAMES: Record<string, { min: number; max: number; async?: boolean }> = {
  'buzzer-trivia': { min: 1, max: 16 }, quips: { min: 3, max: 12 },
  'read-my-mind': { min: 2, max: 12 }, 'think-alike': { min: 3, max: 16 },
  'colour-clues': { min: 3, max: 10 }, spymaster: { min: 4, max: 12 },
  'cover-blown': { min: 3, max: 25 }, poker: { min: 2, max: 8 },
  blackjack: { min: 1, max: 8 }, cheat: { min: 3, max: 10 },
  'bust-or-stay': { min: 3, max: 16 }, 'who-is-it': { min: 2, max: 2, async: true },
  'four-in-a-row': { min: 2, max: 2, async: true }, 'tic-tac-toe': { min: 2, max: 2, async: true },
  'ultimate-tic-tac-toe': { min: 2, max: 2, async: true },
};
interface Player { id: string; name: string; token: string; kind: 'human'; }
interface Room {
  schemaVersion: 1;
  roomCode: string; game: string; hostKey: string; hostId: string; inviteToken: string;
  players: Player[]; status: 'lobby' | 'playing' | 'ended'; revision: number;
  settings: Record<string, unknown>; asynchronous: boolean; locked: boolean;
  lastActivity: number; gameState: unknown; seen: string[];
  /** The creator only runs the room: hostId holds no seat. Absent when the host plays. */
  hosting?: true;
  chat?: {id:string;playerId:string;name:string;text:string;at:number}[];
}
interface Identity { role: 'player' | 'display' | 'host'; playerId?: string; }
const DAY = 86_400_000;
const cleanName = (name: unknown) => typeof name === 'string' ? name.trim().slice(0, 24) || 'Friend' : 'Friend';
const credential = () => crypto.randomUUID() + crypto.randomUUID();
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected an object.');
  return value as Record<string, unknown>;
}
/** New games reuse the existing one-room-per-Durable-Object architecture.
 * Private host/reconnect credentials never occur in public room projections or logs; invitation metadata is deliberately shareable. */
export class NightRoom {
  private room: Room | null = null;
  private incompatible = false;
  private rates = new Map<string, { at: number; count: number }>();
  constructor(private ctx: DurableObjectState, private env: Env) {
    ctx.blockConcurrencyWhile(async () => {
      const stored = await ctx.storage.get<unknown>('room');
      if (stored === undefined || stored === null) return;
      if (typeof stored !== 'object' || !('schemaVersion' in stored) || stored.schemaVersion !== 1) {
        this.incompatible = true; return;
      }
      this.room = stored as Room;
      if(this.room.game==='ultimate-tic-tac-toe' && this.room.gameState) {
        const recovered=recoverBoardGame(this.room.gameState as BoardState);
        if(recovered!==this.room.gameState) {
          this.room.gameState=recovered; this.room.status='ended'; this.room.revision++;
          await this.save(); // Preserve lastActivity, board, scores and expiry.
        }
      }
    });
  }
  private expiryDays(room: Room): number { const days=room.settings.expiryDays; return room.asynchronous ? (typeof days === 'number' && Number.isInteger(days) && days>=1 && days<=30 ? days : 7) : 1; }
  private expiry(room: Room): number { return room.lastActivity + DAY * this.expiryDays(room); }
  private active(): Room | null { return this.room && this.expiry(this.room) > Date.now() ? this.room : null; }
  private enabled(game: string): boolean {
    const disabled = (this.env.NIGHT_DISABLED_GAMES ?? '').split(',').map(s => s.trim());
    return Object.hasOwn(NIGHT_GAMES, game) && !disabled.includes(game) && !disabled.includes('*');
  }
  private rate(key: string, cap = 60): void {
    const now = Date.now();
    const old = this.rates.get(key);
    const entry = !old || now - old.at > 60_000 ? { at: now, count: 0 } : old;
    entry.count++;
    if (this.rates.size > 2000) this.rates.clear();
    this.rates.set(key, entry);
    if (entry.count > cap) throw Error('Please wait a moment before trying again.');
  }
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (this.incompatible) return Response.json({ error: 'This room needs a compatible server version. Stored data has been preserved.' }, { status: 503 });
      if (url.pathname === '/allocate-rate' && request.method === 'POST') {
        this.rate(request.headers.get('X-Client-Address') ?? 'unknown', 20);
        return new Response(null, { status: 204 });
      }
      if (url.pathname === '/init' && request.method === 'POST') {
        if (this.active()) return Response.json({ error: 'Room code already in use.' }, { status: 409 });
        const body = object(await request.json());
        const game = String(body.game);
        if (!this.enabled(game)) return Response.json({ error: 'This game is currently unavailable.' }, { status: 400 });
        if (body.async && !NIGHT_GAMES[game].async) throw Error('This game requires live play.');
        const hosting = body.hosting === true;
        if (hosting && body.async) throw Error('Challenges need the host to play.');
        const player: Player = { id: crypto.randomUUID(), token: credential(), name: cleanName(body.name), kind: 'human' };
        this.room = {
          schemaVersion: 1, roomCode: String(body.roomCode), game, hostKey: credential(), hostId: player.id,
          inviteToken: credential(), players: hosting ? [] : [player], ...(hosting ? { hosting: true as const } : {}), status: 'lobby', revision: 0,
          settings: validateNightSettings(game, body.settings ?? {}), asynchronous: body.async === true,
          locked: false, lastActivity: Date.now(), gameState: null, seen: [], chat: [],
        };
        await this.save();
        return Response.json({ roomCode: this.room.roomCode, hostKey: this.room.hostKey,
          inviteToken: this.room.inviteToken, ...(hosting ? { hosting: true } : { playerId: player.id, reconnectToken: player.token }) }, { status: 201 });
      }
      const room = this.active();
      if (url.pathname === '/exists') return Response.json({ exists: !!room, game: room?.game ?? null,
        status: room?.status ?? null, playerCount: room?.players.length ?? 0,
        canJoin: !!room && !room.locked && room.status === 'lobby' && room.players.length < NIGHT_GAMES[room.game].max,
        expiresAt: room ? this.expiry(room) : null });
      if (!room) return Response.json({ error: 'Room expired or not found.' }, { status: 404 });
      if (!this.enabled(room.game)) return Response.json({ error: 'This game has been disabled.' }, { status: 503 });
      if (url.pathname === '/ws') {
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected WebSocket.', { status: 426 });
        if (this.ctx.getWebSockets().length >= 48) return new Response('Too many connections.', { status: 429 });
        this.rate(request.headers.get('CF-Connecting-IP') ?? 'socket', 120);
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1]);
        return new Response(null, { status: 101, webSocket: pair[0] });
      }
      // Async status never includes secret state and does not extend expiry.
      if (url.pathname === '/state') {
        const player = room.players.find(p => p.id === request.headers.get('X-Player-Id') && p.token === request.headers.get('X-Reconnect-Token'));
        if (!player) return Response.json({ error: 'Reconnect credentials required.' }, { status: 401 });
        return Response.json(this.message(room, { role: 'player', playerId: player.id }));
      }
      return new Response('Not found', { status: 404 });
    } catch (e) { return Response.json({ error: e instanceof Error ? e.message : 'Invalid request.' }, { status: 400 }); }
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    try {
      if (typeof raw !== 'string' || raw.length > 262_144) throw Error('Invalid message.');
      if (this.incompatible) throw Error('Room server version is incompatible.');
      const msg = object(JSON.parse(raw));
      const room = this.active();
      if (!room) throw Error('Room expired.');
      if (!this.enabled(room.game)) throw Error('This game is disabled.');
      this.rate((ws.deserializeAttachment() as Identity | null)?.playerId ?? 'anonymous', 180);
      if (msg.type === 'hello') {
        if (msg.role === 'display') {
          ws.serializeAttachment({ role: 'display' } satisfies Identity);
        } else if (msg.role === 'host') {
          if (!room.hosting || msg.hostKey !== room.hostKey) throw Error('Invalid host credentials.');
          ws.serializeAttachment({ role: 'host', playerId: room.hostId } satisfies Identity);
          room.lastActivity = Date.now();
          await this.save();
        } else if (msg.role === 'player') {
          let player = room.players.find(p => p.id === msg.playerId && p.token === msg.reconnectToken);
          if (!player) {
            if (msg.playerId || msg.reconnectToken) throw Error('Invalid reconnect credentials.');
            if (room.locked || room.status !== 'lobby') throw Error('This room is not accepting players.');
            if (room.players.length >= NIGHT_GAMES[room.game].max) throw Error('This room is full.');
            // A room code is an intentional in-person invitation. Links additionally
            // carry a revocable opaque invite credential; stale links are rejected.
            if (msg.inviteToken !== undefined && msg.inviteToken !== room.inviteToken) throw Error('This invitation has expired. Ask the host for a new link.');
            player = { id: crypto.randomUUID(), token: credential(), name: cleanName(msg.name), kind: 'human' };
            room.players.push(player);
          }
          ws.serializeAttachment({ role: 'player', playerId: player.id } satisfies Identity);
          room.lastActivity = Date.now();
          room.revision++;
          await this.save();
        } else throw Error('Unknown role.');
        this.broadcast(room);
        return;
      }
      const who = ws.deserializeAttachment() as Identity | null;
      if (!who?.playerId || who.role === 'display') throw Error('Player credentials required.');
      if (typeof msg.id !== 'string' || msg.id.length > 100 || !msg.id) throw Error('An action identifier is required.');
      const actionKey = `${who.playerId}:${msg.id}`;
      if (room.seen.includes(actionKey)) { ws.send(JSON.stringify(this.message(room, who))); return; }
      if (msg.type === 'chat') {
        if (who.role === 'host') throw Error('Join on your phone to chat.');
        const text=sanitizePartyText(msg.text);
        this.rate(who.playerId + ':chat',30);
        const sender=room.players.find(player=>player.id===who.playerId)!;
        room.chat=[...(room.chat ?? []).slice(-29),{id:crypto.randomUUID(),playerId:sender.id,name:sender.name,text,at:Date.now()}];
        room.seen=[...room.seen.slice(-255),actionKey];
        room.lastActivity=Date.now();
        // Discussion must not invalidate a simultaneous legal game move.
        await this.save(); this.broadcast(room); return;
      }
      let changed = false;
      if (msg.type === 'action') {
        if (room.status !== 'playing') throw Error('The game has not started.');
        if (msg.revision !== room.revision && !sameNightStep(room.game, room.gameState, object(msg.action))) throw Error('The game changed. Please try your move again.');
        if (object(msg.action).type === 'next' && (room.hostId !== who.playerId || msg.hostKey !== room.hostKey)) throw Error('Host advances rounds.');
        // A host without a seat moves the game along but never plays a turn. These steps
        // are not tied to a seat, so the first seat stands in for the reducers' checks.
        let actor = who.playerId;
        if (who.role === 'host') {
          if (msg.hostKey !== room.hostKey || !['next', 'next-round', 'merge'].includes(String(object(msg.action).type))) throw Error('Players make their moves on their own phones.');
          actor = room.players[0].id;
        }
        room.gameState = actNightGame(room.game, room.gameState, room.players.map(p => p.id), actor, object(msg.action), Date.now());
        if (nightGameFinished(room.game, room.gameState)) room.status = 'ended';
        changed = true;
      } else {
        if (room.hostId !== who.playerId || msg.hostKey !== room.hostKey) throw Error('Host permission required.');
        if (msg.type === 'start' || msg.type === 'rematch') {
          if (msg.type === 'start' && room.status !== 'lobby') throw Error('Already started.');
          if (msg.type === 'rematch' && room.status !== 'ended') throw Error('Finish the current game first.');
          if (room.players.length < NIGHT_GAMES[room.game].min) throw Error('More players are needed.');
          room.gameState = createNightGame(room.game, room.players.map(p => p.id), room.settings, Date.now());
          room.status = 'playing'; changed = true;
        } else if (msg.type === 'set-game') {
          if (room.status === 'playing') throw Error('Finish the current game before switching.');
          const game = String(msg.game);
          if (!this.enabled(game)) throw Error('This game is currently unavailable.');
          if (room.players.length > NIGHT_GAMES[game].max) throw Error('Too many players for that game.');
          if (msg.async && (room.hosting || !NIGHT_GAMES[game].async)) throw Error('This game requires live play.');
          const settings = validateNightSettings(game, msg.settings ?? {});
          room.game = game; room.asynchronous = msg.async === true;
          room.settings = settings;
          room.gameState = null; room.status = 'lobby'; changed = true;
        } else if (msg.type === 'set-content') {
          if (room.status === 'playing') throw Error('Finish the game before editing content.');
          const settings = { ...room.settings };
          if (msg.content === null) delete settings.content; else settings.content=msg.content;
          room.settings=validateNightSettings(room.game, settings); changed=true;
        } else if (msg.type === 'set-imposter') {
          if (room.status === 'playing') throw Error('Finish the game before changing its settings.');
          room.settings=validateNightSettings(room.game, { ...room.settings, imposter: msg.imposter }); changed=true;
        } else if (msg.type === 'lock') { room.locked = !room.locked; changed = true; }
        else if (msg.type === 'revoke') { room.inviteToken = credential(); changed = true; }
        else throw Error('Unknown command.');
      }
      if (changed) {
        room.seen = [...room.seen.slice(-255), actionKey];
        room.revision++; room.lastActivity = Date.now();
        await this.save(); this.broadcast(room);
      }
    } catch (e) {
      try { ws.send(JSON.stringify({ type: 'error', message: e instanceof Error ? e.message : 'Invalid move.' })); } catch { /* closed */ }
    }
  }
  async webSocketClose(): Promise<void> { const room = this.active(); if (room) this.broadcast(room); }
  async webSocketError(): Promise<void> { await this.webSocketClose(); }
  async alarm(): Promise<void> {
    if (this.incompatible) return;
    const room = this.active();
    if (!room) {
      for (const ws of this.ctx.getWebSockets()) ws.close(1000, 'room-expired');
      this.room = null; await this.ctx.storage.deleteAll(); return;
    }
    if (room.status === 'playing' && !room.asynchronous) {
      const updated = tickNightGame(room.game, room.gameState, Date.now());
      if (updated !== room.gameState) {
        room.gameState = updated; room.revision++;
        if (nightGameFinished(room.game, updated)) room.status = 'ended';
        this.broadcast(room);
      }
    }
    await this.save();
  }
  private async save(): Promise<void> {
    if (!this.room) return;
    await this.ctx.storage.put('room', this.room);
    const deadline = this.room.status === 'playing' && !this.room.asynchronous ? nightDeadline(this.room.game, this.room.gameState) : null;
    await this.ctx.storage.setAlarm(Math.min(this.expiry(this.room), deadline ?? this.expiry(this.room)));
  }
  private message(room: Room, who: Identity | null): unknown {
    const id = who?.role === 'player' ? who.playerId : undefined;
    const player = room.players.find(p => p.id === id);
    const connected = new Set(this.ctx.getWebSockets().map(ws => (ws.deserializeAttachment() as Identity | null)?.playerId));
    const scores = room.gameState ? nightGameScores(room.game, room.gameState, room.players.map(p => p.id)) : {};
    return { type: 'state', snapshot: { roomCode: room.roomCode, game: room.game,
      status: room.status, chat:room.chat ?? [], players: room.players.map(p => ({ id: p.id, name: p.name, kind: p.kind, score: scores[p.id] ?? 0, connected: connected.has(p.id) })),
      revision: room.revision, expiresAt: this.expiry(room), invitation: {token:room.inviteToken,expiresAt:this.expiry(room)}, locked: room.locked,
      asynchronous: room.asynchronous, expiryDays: this.expiryDays(room), settings: {bestOf:room.settings.bestOf ?? 1,buzzer:room.settings.buzzer ?? false,...(room.game==='cover-blown'?{imposter:room.settings.imposter ?? DEFAULT_IMPOSTER_OPTIONS}:{})}, serverNow: Date.now(),
      gameState: room.gameState ? projectNightGame(room.game, room.gameState, room.players.map(p => p.id), id) : null },
      you: player ? { playerId: player.id, host: room.hostId === player.id, reconnectToken: player.token, inviteToken: room.inviteToken,
        ...(room.hostId === player.id ? { ...(room.status !== 'playing' ? { content: room.settings.content ?? {} } : {}) } : {}) } : who?.role === 'host' ? { host: true, hosting: true, inviteToken: room.inviteToken,
        ...(room.status !== 'playing' ? { content: room.settings.content ?? {} } : {}) } : null };
  }
  private broadcast(room: Room): void {
    for (const ws of this.ctx.getWebSockets()) {
      const who = ws.deserializeAttachment() as Identity | null;
      if (!who) continue;
      try { ws.send(JSON.stringify(this.message(room, who))); } catch { /* closed */ }
    }
  }
}
