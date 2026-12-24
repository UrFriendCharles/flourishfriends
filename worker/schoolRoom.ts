import type { Env } from './index';
import { MAX_STUDENTS, advance, cleanProfile, cleanSettings, currentRun, endDay, everyoneDone, newRoom, overrideAnswer, parseMath, parseWords, project, startDay, submit, togglePause, type Room, type Student, type SubjectId, type Viewer } from '../src/school/engine';

type Identity = { role: 'teacher' } | { role: 'tv' } | { role: 'student'; id: string; host?: boolean };
/** Rooms are single-party: photos, answers and grades are erased after six idle hours. */
export const SCHOOL_IDLE_MS = 6 * 3_600_000;
/** How long a phone may drop off before the class stops waiting for it. */
const ABSENT_MS = 20_000;
const MAX_PHOTO = 160_000;
const credential = () => crypto.randomUUID() + crypto.randomUUID();
const record = (value: unknown): Record<string, unknown> => { if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid message.'); return value as Record<string, unknown>; };

/** Back to School: one Durable Object per classroom, same hibernating WebSocket pattern as NightRoom.
 * Students are stored under their own keys so thirty people answering at once stay cheap to save. */
export class SchoolRoom {
  private room: Room | null = null;
  private students = new Map<string, Student>();
  private rates = new Map<string, { at: number; count: number }>();
  private seen = new Map<string, number>();
  private pending: ReturnType<typeof setTimeout> | null = null;
  constructor(private ctx: DurableObjectState, _env: Env) {
    ctx.blockConcurrencyWhile(async () => {
      const room = await ctx.storage.get<Room>('room');
      if (!room || room.v !== 1) return;
      this.room = room;
      const saved = [...(await ctx.storage.list<Student>({ prefix: 'student:' })).values()].sort((a, b) => a.joinedAt - b.joinedAt);
      for (const s of saved) this.students.set(s.id, s);
    });
  }
  private active(): Room | null { return this.room && this.room.lastActivity + SCHOOL_IDLE_MS > Date.now() ? this.room : null; }
  private list(): Student[] { return [...this.students.values()]; }
  private rate(key: string, cap: number) {
    const now = Date.now(); const old = this.rates.get(key); const entry = !old || now - old.at > 60_000 ? { at: now, count: 0 } : old;
    if (this.rates.size > 2000) this.rates.clear();
    entry.count++; this.rates.set(key, entry);
    if (entry.count > cap) throw Error('Slow down a little and try again.');
  }
  private identity(ws: WebSocket) { return ws.deserializeAttachment() as Identity | null; }
  private sockets() { return this.ctx.getWebSockets().filter(ws => ws.readyState === 1 || ws.readyState === undefined); }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/allocate-rate') { this.rate(request.headers.get('X-Client-Address') ?? 'unknown', 20); return new Response(null, { status: 204 }); }
      if (url.pathname === '/init' && request.method === 'POST') {
        if (this.active()) return Response.json({ error: 'Room code already in use.' }, { status: 409 });
        await this.erase();
        const body = record(await request.json());
        this.room = newRoom(String(body.code), credential(), Date.now());
        await this.save();
        return Response.json({ code: this.room.code, hostKey: this.room.hostKey }, { status: 201 });
      }
      const room = this.active();
      if (url.pathname === '/exists') return Response.json({ exists: !!room, canJoin: !!room && !room.locked && this.students.size < MAX_STUDENTS });
      if (!room) return Response.json({ error: 'That classroom has closed.' }, { status: 404 });
      const photo = url.pathname.match(/^\/photo\/([0-9a-f-]{36})$/);
      if (photo) {
        const bytes = await this.ctx.storage.get<Uint8Array>(`photo:${photo[1]}`);
        if (!bytes) return new Response('Not found', { status: 404 });
        return new Response(bytes as Uint8Array<ArrayBuffer>, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=21600' } });
      }
      if (url.pathname === '/ws') {
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected WebSocket.', { status: 426 });
        if (this.ctx.getWebSockets().length >= 120) return new Response('Too many connections.', { status: 429 });
        const pair = new WebSocketPair();
        this.ctx.acceptWebSocket(pair[1]);
        return new Response(null, { status: 101, webSocket: pair[0] });
      }
      return new Response('Not found', { status: 404 });
    } catch (e) { return Response.json({ error: e instanceof Error ? e.message : 'Invalid request.' }, { status: 400 }); }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    try {
      if (typeof raw !== 'string' || raw.length > 300_000) throw Error('That is too large to send.');
      const msg = record(JSON.parse(raw)); const room = this.active(); const now = Date.now();
      if (!room) { ws.send(JSON.stringify({ type: 'gone' })); return; }
      if (msg.type === 'ping') { ws.send('{"type":"pong"}'); return; }
      if (msg.type === 'hello') { await this.hello(ws, msg, room, now); return; }
      const who = this.identity(ws);
      if (!who || who.role === 'tv') throw Error('This screen is only for watching.');
      this.rate(who.role === 'student' ? who.id : 'teacher', 400);
      const student = who.role === 'student' ? this.students.get(who.id) : undefined;
      if (who.role === 'student' && !student) throw Error('You are no longer enrolled in this class.');
      room.lastActivity = now;

      if (msg.type === 'answer' && student) {
        submit(room, student, String(msg.q), msg.value, now);
        await this.saveStudent(student);
        if (await this.settle(now)) return;
        this.send(ws, room, now); this.sendLater();
        return;
      }
      if (msg.type === 'profile' && student) {
        const next = cleanProfile(record(msg.data));
        if (!next.name) throw Error('Your student ID needs a name.');
        Object.assign(student, next); await this.photo(student, msg.photo);
        await this.saveStudent(student); this.sendLater(); this.send(ws, room, now); return;
      }
      await this.command(who, msg, room, now);
    } catch (e) {
      try { ws.send(JSON.stringify({ type: 'error', message: e instanceof SyntaxError ? 'Invalid message.' : e instanceof Error ? e.message : 'Something went wrong.' })); } catch { /* closed */ }
    }
  }

  private async hello(ws: WebSocket, msg: Record<string, unknown>, room: Room, now: number) {
    const host = typeof msg.hostKey === 'string' && msg.hostKey === room.hostKey;
    if (msg.role === 'teacher') {
      if (!host) throw Error('This device is not the teacher for that class.');
      ws.serializeAttachment({ role: 'teacher' } satisfies Identity);
    } else if (msg.role === 'tv') ws.serializeAttachment({ role: 'tv' } satisfies Identity);
    else if (msg.role === 'student') {
      let student = typeof msg.id === 'string' ? this.students.get(msg.id) : undefined;
      if (student && student.token !== msg.token) student = undefined;
      if (!student) {
        if (!msg.data) { ws.send(JSON.stringify({ type: 'enroll' })); return; }
        if (room.locked) throw Error('The classroom door is closed. Ask the teacher to open it.');
        if (this.students.size >= MAX_STUDENTS) throw Error('This class is full.');
        const data = cleanProfile(record(msg.data));
        if (!data.name) throw Error('Your student ID needs a name.');
        if (this.list().some(s => s.name.toLowerCase() === data.name.toLowerCase())) throw Error('Someone already has that name. Add a last initial.');
        student = { id: crypto.randomUUID(), token: credential(), photo: null, joinedAt: now, work: {}, ...data };
        await this.photo(student, msg.photo);
        this.students.set(student.id, student); await this.saveStudent(student);
      }
      ws.serializeAttachment({ role: 'student', id: student.id, ...(host ? { host: true } : {}) } satisfies Identity);
      this.seen.delete(student.id);
      ws.send(JSON.stringify({ type: 'you', id: student.id, token: student.token }));
      room.lastActivity = now;
    } else throw Error('Unknown role.');
    await this.save(); this.send(ws, room, now); this.sendLater();
  }

  private async command(who: Identity, msg: Record<string, unknown>, room: Room, now: number) {
    const host = who.role === 'teacher' || (who.role === 'student' && !!who.host);
    const deputy = who.role === 'student' && room.deputyId === who.id;
    if (!host && !(deputy && ['next', 'pause', 'repeat'].includes(String(msg.type)))) throw Error('Only the teacher can do that.');
    const between = room.phase === 'lobby' || room.phase === 'final'; const everyone = this.list();
    const target = typeof msg.student === 'string' ? this.students.get(msg.student) : undefined;
    switch (msg.type) {
      case 'settings':
        if (!between) throw Error('Change the schedule before school starts.');
        room.settings = cleanSettings(msg.settings); break;
      case 'content':
        if (!between) throw Error('Change questions before school starts.');
        if (msg.words !== undefined) room.customWords = parseWords(msg.words);
        if (msg.math !== undefined) room.customMath = parseMath(msg.math);
        break;
      case 'theme': room.settings.christmas = msg.on === true; break;
      case 'start':
        if (!between) throw Error('School is already in session.');
        startDay(room, everyone, now, Math.random); await this.saveAllStudents(); break;
      case 'next':
        // The phase and question guard against a double tap or the clock winning the race.
        if (msg.at !== `${room.step}:${room.phase}:${currentRun(room)?.qi ?? 0}`) return;
        advance(room, everyone, now, Math.random); await this.saveAllStudents(); break;
      case 'pause': togglePause(room, now); break;
      case 'repeat': room.sayNonce++; break;
      case 'lock': room.locked = !room.locked; break;
      case 'deputy': room.deputyId = target && room.deputyId !== target.id ? target.id : null; break;
      case 'reader':
        if (currentRun(room)?.id === 'spelling' && !currentRun(room)!.done) throw Error('Pick the word reader before the Spelling Bee starts.');
        room.readerId = target && room.readerId !== target.id ? target.id : null; break;
      case 'override':
        if (!target) throw Error('Student not found.');
        overrideAnswer(room, target, msg.subject as SubjectId, String(msg.q), msg.correct === true); await this.saveStudent(target); break;
      case 'remove':
        if (!target) throw Error('Student not found.');
        this.students.delete(target.id); if (room.deputyId === target.id) room.deputyId = null; if (room.readerId === target.id) room.readerId = null;
        await this.ctx.storage.delete([`student:${target.id}`, ...(target.photo ? [`photo:${target.photo}`] : [])]);
        for (const other of this.sockets()) { const id = this.identity(other); if (id?.role === 'student' && id.id === target.id) { other.send('{"type":"removed"}'); other.close(1000, 'removed'); } }
        break;
      case 'end': endDay(room, now); break;
      case 'lobby':
        if (room.phase !== 'final') throw Error('Finish the school day first.');
        room.phase = 'lobby'; room.plan = []; room.step = -1; for (const s of everyone) s.work = {}; await this.saveAllStudents(); break;
      case 'erase':
        for (const other of this.sockets()) { other.send('{"type":"gone"}'); other.close(1000, 'erased'); }
        await this.erase(); return;
      default: throw Error('Unknown command.');
    }
    await this.save(); this.broadcast();
  }

  private async photo(student: Student, value: unknown) {
    if (value === undefined) return;
    if (student.photo) await this.ctx.storage.delete(`photo:${student.photo}`);
    student.photo = null;
    if (value === null) return;
    const match = typeof value === 'string' && value.length < MAX_PHOTO * 1.4 ? value.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/) : null;
    if (!match) throw Error('That photo could not be used. Try another one.');
    const bytes = Uint8Array.from(atob(match[1]), c => c.charCodeAt(0));
    if (bytes.length > MAX_PHOTO || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw Error('That photo could not be used. Try another one.');
    const id = crypto.randomUUID(); await this.ctx.storage.put(`photo:${id}`, bytes); student.photo = id;
  }

  private connected(): Set<string> { const ids = new Set<string>(); for (const ws of this.sockets()) { const who = this.identity(ws); if (who?.role === 'student') ids.add(who.id); } return ids; }
  /** Move on early once everybody present has finished. */
  private async settle(now: number): Promise<boolean> {
    const room = this.room!; const here = this.connected();
    if (!everyoneDone(room, this.list(), id => here.has(id) || now - (this.seen.get(id) ?? 0) < ABSENT_MS)) return false;
    advance(room, this.list(), now, Math.random); await this.save(); await this.saveAllStudents(); this.broadcast(); return true;
  }
  async webSocketClose(ws: WebSocket): Promise<void> {
    const who = this.identity(ws);
    // Finish the handshake, or the phone's old socket lingers and still counts as present.
    try { ws.close(1000, 'bye'); } catch { /* already closed */ }
    if (who?.role === 'student') this.seen.set(who.id, Date.now());
    if (this.active()) this.sendLater();
  }
  async webSocketError(ws: WebSocket): Promise<void> { await this.webSocketClose(ws); }
  async alarm(): Promise<void> {
    const room = this.active(); const now = Date.now();
    if (!room) {
      for (const ws of this.ctx.getWebSockets()) { try { ws.send('{"type":"gone"}'); ws.close(1000, 'expired'); } catch { /* closed */ } }
      await this.erase(); return;
    }
    if (room.deadline !== null && now >= room.deadline) { advance(room, this.list(), now, Math.random); await this.saveAllStudents(); this.broadcast(); }
    await this.save();
  }

  private async erase() { this.room = null; this.students.clear(); this.seen.clear(); await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  private async saveStudent(s: Student) { await this.ctx.storage.put(`student:${s.id}`, s); }
  private async saveAllStudents() { await Promise.all(this.list().map(s => this.saveStudent(s))); }
  private async save() {
    if (!this.room) return;
    await this.ctx.storage.put('room', this.room);
    const expiry = this.room.lastActivity + SCHOOL_IDLE_MS;
    await this.ctx.storage.setAlarm(Math.min(expiry, this.room.deadline ?? expiry));
  }
  private viewer(who: Identity): Viewer {
    // A teacher playing on their only phone also has to be the voice for spelling.
    if (who.role === 'student' && who.host) return { ...who, speaker: !this.sockets().some(ws => this.identity(ws)?.role === 'teacher') };
    return who;
  }
  private send(ws: WebSocket, room: Room, now: number, here = this.connected()) {
    const who = this.identity(ws); if (!who) return;
    if (who.role === 'student' && !this.students.has(who.id)) return;
    try { ws.send(JSON.stringify({ type: 'state', view: project(room, this.list(), this.viewer(who), id => here.has(id), now) })); } catch { /* closed */ }
  }
  private broadcast() {
    if (this.pending) { clearTimeout(this.pending); this.pending = null; }
    const room = this.room; if (!room) return; const here = this.connected(); const now = Date.now();
    for (const ws of this.sockets()) this.send(ws, room, now, here);
  }
  /** Progress updates are batched; phones mid-exam do not need everyone else's counter. */
  private sendLater() {
    if (this.pending) return;
    this.pending = setTimeout(() => {
      this.pending = null; const room = this.room; if (!room) return; const here = this.connected(); const now = Date.now();
      for (const ws of this.sockets()) if (room.phase !== 'exam' || this.identity(ws)?.role !== 'student') this.send(ws, room, now, here);
    }, 350);
  }
}
