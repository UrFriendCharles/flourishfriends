import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  isValidRoomCode,
  type CreateRoomRequest,
  type CreateRoomResponse,
} from "../src/logic/roomProtocol";
import { CLUB_GAME_TYPE, type CreateClubRoomRequest } from "../src/logic/clubProtocol";
import { decodeShare, shareOgDescription, shareOgTitle } from "../src/logic/scoreShareWire";
import { renderScoreCard } from "./og";
import { GameRoom } from "./gameRoom";
import { ClubRoom } from "./clubRoom";
import { NightRoom, NIGHT_GAMES } from "./nightRoom";
import { SchoolRoom } from "./schoolRoom";

export { GameRoom, ClubRoom, NightRoom, SchoolRoom };

export interface Env {
  GAME_ROOM: DurableObjectNamespace;
  CLUB_ROOM: DurableObjectNamespace;
  ASSETS: Fetcher;
  NIGHT_ROOM: DurableObjectNamespace;
  NIGHT_DISABLED_GAMES?: string;
  SCHOOL_ROOM: DurableObjectNamespace;
}

// Only /api/* and /ws/* reach this worker (run_worker_first in wrangler.jsonc);
// everything else is served straight from static assets.

function privateResponse(response: Response): Response {
  if (response.status === 101) return response;
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function randomRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return Array.from(bytes, (b) => ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length]).join("");
}

function roomStub(env: Env, code: string): DurableObjectStub {
  return env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
}

function clubStub(env: Env, code: string): DurableObjectStub {
  return env.CLUB_ROOM.get(env.CLUB_ROOM.idFromName(code));
}

interface RoomExistsPayload {
  exists: boolean;
  status: string | null;
  playerCount: number;
  canJoin: boolean;
  gameType?: string | null;
}

async function roomExists(stub: DurableObjectStub): Promise<RoomExistsPayload> {
  const res = await stub.fetch("https://room/exists");
  return (await res.json()) as RoomExistsPayload;
}

/**
 * Every game shares one room-code space, so a code handed out for 0.5% Club
 * can never collide with a live flag-quiz room (and vice versa) — players type
 * four letters and land in the right game.
 */
async function claimRoomCode(
  makeInit: (code: string, hostKey: string) => { stub: DurableObjectStub; body: unknown },
  otherNamespace: (code: string) => DurableObjectStub
): Promise<Response> {
  const hostKey = crypto.randomUUID();

  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = randomRoomCode();
    if ((await roomExists(otherNamespace(roomCode))).exists) continue; // in use by the other game
    const { stub, body } = makeInit(roomCode, hostKey);
    const res = await stub.fetch("https://room/init", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (res.status === 201) {
      const payload: CreateRoomResponse = { roomCode, hostKey };
      return Response.json(payload, { status: 201 });
    }
    if (res.status === 400) return res; // invalid settings/questions — don't retry
    // 409: code collision with an active room — try another code
  }
  return Response.json({ error: "could not allocate a room code" }, { status: 503 });
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  let body: CreateRoomRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }
  return claimRoomCode(
    (roomCode, hostKey) => ({
      stub: roomStub(env, roomCode),
      body: { roomCode, hostKey, settings: body.settings, questions: body.questions },
    }),
    (code) => clubStub(env, code)
  );
}

async function createClubRoom(request: Request, env: Env): Promise<Response> {
  let body: CreateClubRoomRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }
  return claimRoomCode(
    (roomCode, hostKey) => ({
      stub: clubStub(env, roomCode),
      body: { roomCode, hostKey, settings: body.settings, questions: body.questions },
    }),
    (code) => roomStub(env, code)
  );
}

// Sets one attribute on the matched element (used to rewrite <meta> tags).
class AttrSetter {
  constructor(
    private attr: string,
    private value: string
  ) {}
  element(el: Element) {
    el.setAttribute(this.attr, this.value);
  }
}

// Replaces an element's text content (used for <title>).
class TextSetter {
  constructor(private value: string) {}
  element(el: Element) {
    el.setInnerContent(this.value, { html: false });
  }
}

// Serve index.html for a /score/ link with Open Graph tags rewritten to the
// shared score, so it unfurls as a rich card instead of a bare URL. The SPA
// still reads the same ?s= payload on the client to render the live page.
async function renderScorePage(
  env: Env,
  url: URL,
  shareId: string,
  encoded: string | null
): Promise<Response> {
  const html = await env.ASSETS.fetch(new Request(new URL("/index.html", url.origin)));
  const share = encoded ? decodeShare(shareId, encoded) : null;
  if (!share) return html; // no/invalid payload — keep the default card

  const title = shareOgTitle(share);
  const desc = shareOgDescription(share);
  const canonical = `${url.origin}/score/${shareId}?s=${encodeURIComponent(encoded!)}`;
  const image = `${url.origin}/api/og/score?s=${encodeURIComponent(encoded!)}`;

  return new HTMLRewriter()
    .on("title", new TextSetter(title))
    .on('meta[property="og:title"]', new AttrSetter("content", title))
    .on('meta[name="twitter:title"]', new AttrSetter("content", title))
    .on('meta[property="og:description"]', new AttrSetter("content", desc))
    .on('meta[name="twitter:description"]', new AttrSetter("content", desc))
    .on('meta[name="description"]', new AttrSetter("content", desc))
    .on('meta[property="og:url"]', new AttrSetter("content", canonical))
    .on('meta[property="og:image"]', new AttrSetter("content", image))
    .on('meta[name="twitter:image"]', new AttrSetter("content", image))
    .transform(html);
}

// Back to School classrooms use five-letter codes, so they never overlap the
// four-letter (Flag Game / Club) or six-letter (Game Night) rooms.
async function schoolRoute(request: Request, env: Env, url: URL): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return new Response('Origin not allowed', { status: 403 });
  const room = (name: string) => env.SCHOOL_ROOM.get(env.SCHOOL_ROOM.idFromName(name));
  if (request.method === 'POST' && url.pathname === '/api/school/rooms') {
    const limited = await room('__allocation__').fetch('https://room/allocate-rate', { method: 'POST', headers: { 'X-Client-Address': request.headers.get('CF-Connecting-IP') ?? 'unknown' } });
    if (!limited.ok) return Response.json({ error: 'Too many classrooms opened. Please wait a minute.' }, { status: 429 });
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length]).join('');
      const result = await room(code).fetch('https://room/init', { method: 'POST', body: JSON.stringify({ code }) });
      if (result.status !== 409) return privateResponse(result);
    }
    return Response.json({ error: 'Could not open a classroom.' }, { status: 503 });
  }
  const match = url.pathname.match(/^\/(api\/school\/rooms|ws\/school)\/([A-Z]{5})(\/photo\/[0-9a-f-]{36})?$/i);
  if (!match) return new Response('Not found', { status: 404 });
  const endpoint = match[1].startsWith('ws') ? '/ws' : match[3] ?? '/exists';
  const response = await room(match[2].toUpperCase()).fetch(new Request('https://room' + endpoint, request));
  return match[3] ? response : privateResponse(response);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (/^\/(api|ws)\/school\//.test(url.pathname)) return schoolRoute(request, env, url);

    // Game Night is isolated from existing four-letter room namespaces.
    if (url.pathname.startsWith('/api/night/') || url.pathname.startsWith('/ws/night/')) {
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) return new Response('Origin not allowed', { status: 403 });
      if (request.method === 'GET' && url.pathname === '/api/night/games') {
        const disabled = (env.NIGHT_DISABLED_GAMES ?? '').split(',').map(s => s.trim());
        return Response.json({ enabled: Object.keys(NIGHT_GAMES).filter(game => !disabled.includes('*') && !disabled.includes(game)) });
      }
      if (request.method === 'POST' && url.pathname === '/api/night/rooms') {
        const guard = env.NIGHT_ROOM.get(env.NIGHT_ROOM.idFromName('__allocation__'));
        const limited = await guard.fetch('https://room/allocate-rate', { method: 'POST', headers: { 'X-Client-Address': request.headers.get('CF-Connecting-IP') ?? 'unknown' } });
        if (!limited.ok) return Response.json({ error: 'Too many room requests. Please wait.' }, { status: 429 });
        if (Number(request.headers.get('Content-Length') ?? 0) > 262144) return new Response('Request too large', { status: 413 });
        let body: Record<string, unknown>;
        try { const raw = await request.text(); if (raw.length > 262144) return new Response('Request too large', { status: 413 }); body = JSON.parse(raw) as Record<string, unknown>; if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error(); }
        catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }); }
        for (let attempt = 0; attempt < 8; attempt++) {
          const bytes = crypto.getRandomValues(new Uint8Array(6));
          const roomCode = Array.from(bytes, b => ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length]).join('');
          const stub = env.NIGHT_ROOM.get(env.NIGHT_ROOM.idFromName(roomCode));
          const result = await stub.fetch('https://room/init', { method: 'POST', body: JSON.stringify({ ...body, roomCode }) });
          if (result.status !== 409) return privateResponse(result);
        }
        return Response.json({ error: 'Could not allocate room' }, { status: 503 });
      }
      const match = url.pathname.match(/^\/(api\/night\/rooms|ws\/night)\/([A-Z]{6})(?:\/(state))?$/i);
      if (match) {
        const code = match[2].toUpperCase();
        const stub = env.NIGHT_ROOM.get(env.NIGHT_ROOM.idFromName(code));
        const endpoint = match[1].startsWith('ws') ? '/ws' : match[3] ? '/state' : '/exists';
        return privateResponse(await stub.fetch(new Request('https://room' + endpoint, request)));
      }
      return new Response('Not found', { status: 404 });
    }

    if (request.method === "POST" && url.pathname === "/api/rooms") {
      return createRoom(request, env);
    }

    if (request.method === "POST" && url.pathname === "/api/club/rooms") {
      return createClubRoom(request, env);
    }

    // Personalized social-preview image for a shared score
    if (request.method === "GET" && url.pathname === "/api/og/score") {
      const encoded = url.searchParams.get("s");
      const share = encoded ? decodeShare("og", encoded) : null;
      const png = share ? await renderScoreCard(share, env.ASSETS, url.origin) : null;
      if (!png) {
        // fall back to the branded default card
        return env.ASSETS.fetch(new Request(new URL("/og-default.png", url.origin)));
      }
      return new Response(png, {
        headers: {
          "content-type": "image/png",
          "cache-control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Rich unfurl for shared score links
    const scoreMatch = url.pathname.match(/^\/score\/([a-zA-Z0-9_-]+)\/?$/);
    if (request.method === "GET" && scoreMatch) {
      return renderScorePage(env, url, scoreMatch[1], url.searchParams.get("s"));
    }

    // One lookup for every game: the phone asks about a code and gets told
    // which controller to open.
    const infoMatch = url.pathname.match(/^\/api\/rooms\/([A-Za-z]+)$/);
    if (request.method === "GET" && infoMatch) {
      const code = infoMatch[1].toUpperCase();
      if (!isValidRoomCode(code)) {
        return Response.json({
          exists: false,
          status: null,
          playerCount: 0,
          canJoin: false,
          gameType: null,
        });
      }
      const flag = await roomExists(roomStub(env, code));
      if (flag.exists) return Response.json({ ...flag, gameType: "flag" });
      const club = await roomExists(clubStub(env, code));
      if (club.exists) return Response.json({ ...club, gameType: CLUB_GAME_TYPE });
      return Response.json({
        exists: false,
        status: null,
        playerCount: 0,
        canJoin: false,
        gameType: null,
      });
    }

    // /ws/c/:code is 0.5% Club; /ws/:code stays the flag quiz.
    const clubWsMatch = url.pathname.match(/^\/ws\/c\/([A-Za-z]+)$/);
    if (clubWsMatch) {
      const code = clubWsMatch[1].toUpperCase();
      if (!isValidRoomCode(code)) return new Response("bad room code", { status: 400 });
      return clubStub(env, code).fetch(new Request("https://room/ws", request));
    }

    const wsMatch = url.pathname.match(/^\/ws\/([A-Za-z]+)$/);
    if (wsMatch) {
      const code = wsMatch[1].toUpperCase();
      if (!isValidRoomCode(code)) return new Response("bad room code", { status: 400 });
      return roomStub(env, code).fetch(new Request("https://room/ws", request));
    }

    return env.ASSETS.fetch(request);
  },
};
