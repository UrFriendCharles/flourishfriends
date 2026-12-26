// Back to School rules. Pure functions over plain data: the Durable Object owns
// storage, sockets and clocks, and only ever sends the output of `project`.
import { CLOUDS, COMMENTS, FILL_TASKS, SCIENCE_BANK, SPELLING, STATES, STATE_ALIASES, WEAK_LINES, type Level, type SpellWord } from './content.ts';

export type SubjectId = 'math' | 'geography' | 'spelling' | 'science' | 'guess';
export type Pace = 'together' | 'own';
export type Phase = 'lobby' | 'intro' | 'exam' | 'question' | 'reveal' | 'results' | 'final';
export const SUBJECTS: { id: SubjectId; name: string; title: string; icon: string; max: number; togetherOnly?: boolean }[] = [
  { id: 'math', name: 'Mathematics', title: 'Multiplication Madness', icon: '🧮', max: 100 },
  { id: 'geography', name: 'Geography', title: 'Name That State', icon: '🌎', max: 50 },
  { id: 'spelling', name: 'Spelling', title: 'Spelling Bee', icon: '🐝', max: 26, togetherOnly: true },
  { id: 'science', name: 'Science', title: 'Science Lab', icon: '🔬', max: 23 },
  { id: 'guess', name: 'Classmates', title: 'Guess the Classmate', icon: '🕵️', max: 20, togetherOnly: true },
];
export const ACADEMIC: SubjectId[] = ['math', 'geography', 'spelling', 'science'];
export const subjectInfo = (id: SubjectId) => SUBJECTS.find(s => s.id === id)!;
export const MAX_STUDENTS = 60;

/** seconds = per question when together, for the whole test when at your own pace. */
export interface SubjectSetting { id: SubjectId; on: boolean; count: number; pace: Pace; seconds: number }
export type Mode = 'quick' | 'day' | 'finals' | 'custom';
export interface Settings {
  mode: Mode; difficulty: Level | 'mixed'; christmas: boolean; auto: boolean;
  geoStyle: 'type' | 'tap' | 'mix'; mathStyle: 'test' | 'speed'; subjects: SubjectSetting[];
}
const preset = (rows: [SubjectId, number, Pace, number][]): SubjectSetting[] => rows.map(([id, count, pace, seconds]) => ({ id, on: true, count, pace, seconds }));
export const PRESETS: Record<'quick' | 'day' | 'finals', SubjectSetting[]> = {
  quick: preset([['math', 20, 'own', 90], ['geography', 12, 'own', 120], ['spelling', 5, 'together', 30], ['science', 7, 'together', 25], ['guess', 5, 'together', 20]]),
  day: preset([['math', 40, 'own', 180], ['geography', 25, 'own', 240], ['spelling', 10, 'together', 30], ['science', 12, 'together', 25], ['guess', 8, 'together', 20]]),
  finals: preset([['math', 100, 'own', 420], ['geography', 50, 'own', 480], ['spelling', 20, 'together', 30], ['science', 23, 'together', 25], ['guess', 12, 'together', 20]]),
};
/** Sensible timer when the teacher flips a subject between the two paces. */
export function defaultSeconds(id: SubjectId, pace: Pace, count: number): number {
  if (pace === 'own') return Math.min(1800, Math.max(60, count * (id === 'math' ? 5 : id === 'geography' ? 10 : 25)));
  return id === 'math' ? 12 : id === 'spelling' ? 30 : id === 'science' ? 25 : 20;
}
export const defaultSettings = (): Settings => ({ mode: 'day', difficulty: 'mixed', christmas: false, auto: true, geoStyle: 'type', mathStyle: 'test', subjects: structuredClone(PRESETS.day) });

export const PROFILE_FIELDS = [
  { key: 'food', label: 'Favorite food', ask: 'Whose favorite food is' }, { key: 'animal', label: 'Favorite animal', ask: 'Whose favorite animal is' },
  { key: 'color', label: 'Favorite color', ask: 'Whose favorite color is' }, { key: 'subject', label: 'Favorite school subject', ask: 'Whose favorite school subject was' },
  { key: 'likes', label: 'I like…', ask: 'Who said they like' }, { key: 'dislikes', label: 'I don’t like…', ask: 'Who said they don’t like' },
  { key: 'dream', label: 'My BIG dream', ask: 'Whose big dream is' },
] as const;
export type Profile = Partial<Record<(typeof PROFILE_FIELDS)[number]['key'], string>>;

type Kind = 'number' | 'text' | 'map' | 'maptap' | 'spell' | 'fill' | 'guess';
export interface Question {
  id: string; kind: Kind; prompt: string; points: number;
  art?: string; slots?: { key: string; label: string }[]; bank?: string[]; choices?: string[]; hint?: string;
  // server only from here down
  answer: string; accept?: string[]; solution?: Record<string, string>; word?: SpellWord; fact?: string;
}
export type AnswerValue = string | Record<string, string>;
export interface Answer { v: AnswerValue; s: number; ms: number; fixed?: boolean }
export interface Work { a: Record<string, Answer>; from: number; exempt?: boolean }
export interface Student {
  id: string; token: string; name: string; avatar: string; photo: string | null; age: string; consent: boolean; profile: Profile;
  joinedAt: number; work: Partial<Record<SubjectId, Work>>;
}
export interface Run { id: SubjectId; pace: Pace; seconds: number; questions: Question[]; qi: number; done: boolean; speed?: boolean; skipped?: boolean }
export interface Room {
  v: 1; code: string; hostKey: string; locked: boolean; settings: Settings; customWords: SpellWord[]; customMath: { prompt: string; answer: string }[];
  lastActivity: number; phase: Phase; plan: Run[]; step: number; deadline: number | null; pausedLeft: number | null; paused: boolean;
  deputyId: string | null; readerId: string | null; sayNonce: number;
}
export type Viewer = { role: 'teacher' } | { role: 'tv' } | { role: 'student'; id: string; host?: boolean; speaker?: boolean };

export function newRoom(code: string, hostKey: string, now: number): Room {
  return { v: 1, code, hostKey, locked: false, settings: defaultSettings(), customWords: [], customMath: [], lastActivity: now, phase: 'lobby', plan: [], step: -1, deadline: null, pausedLeft: null, paused: false, deputyId: null, readerId: null, sayNonce: 0 };
}

// ---------- helpers ----------
export type Rand = () => number;
const shuffle = <T,>(list: readonly T[], rand: Rand): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const hash = (text: string): number => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const seeded = (seed: number): Rand => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const text = (value: unknown, max: number): string => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
export const normalize = (value: string): string => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').trim().replace(/^(the|a|an) /, '').replace(/\s+/g, '');
export function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const slack = (length: number) => length <= 4 ? 0 : length <= 8 ? 1 : 2;
export function matchesText(input: string, targets: string[]): boolean {
  const typed = normalize(input);
  return !!typed && targets.map(normalize).some(t => typed === t || distance(typed, t) <= slack(t.length));
}
export function matchesState(input: string, id: string): boolean {
  const typed = normalize(input);
  if (!typed) return false;
  const exact = (key: string) => [STATES[key], key, ...(STATE_ALIASES[key] ?? [])].some(n => normalize(n) === typed);
  if (exact(id)) return true;
  const mine = distance(typed, normalize(STATES[id]));
  // A typo is fine unless it is at least as close to some other state.
  return mine <= slack(normalize(STATES[id]).length) && Object.keys(STATES).every(k => k === id || (!exact(k) && distance(typed, normalize(STATES[k])) > mine));
}
const spellKey = (value: string) => value.toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

export function grade(q: Question, v: AnswerValue): number {
  if (q.kind === 'fill') {
    if (typeof v === 'string') return 0;
    const keys = Object.keys(q.solution!);
    return keys.filter(k => v[k] === q.solution![k]).length / keys.length;
  }
  if (typeof v !== 'string') return 0;
  if (q.kind === 'number') return v.trim() !== '' && Number(v.replace(/[$,\s]/g, '')) === Number(q.answer) ? 1 : 0;
  if (q.kind === 'map') return matchesState(v, q.answer) ? 1 : 0;
  if (q.kind === 'spell') return spellKey(v) === spellKey(q.answer) ? 1 : 0;
  if (q.kind === 'text') return matchesText(v, [q.answer, ...(q.accept ?? [])]) ? 1 : 0;
  return v === q.answer ? 1 : 0;
}

/** Own-pace feedback appears above the next question, so it always names the answer it is about. */
export function lastMark(q: Pick<Question, 'kind' | 'prompt'>, a: { v: AnswerValue; s: number }): string {
  const icon = a.s === 1 ? '✓' : a.s > 0 ? '½' : '✗';
  if (typeof a.v !== 'string') return `${icon} Last one: ${a.s === 1 ? 'correct' : a.s > 0 ? 'partly right' : 'missed'}`;
  const said = q.kind === 'number' && /^\d+ × \d+$/.test(q.prompt) ? `${q.prompt} = ${a.v}` : `“${q.kind === 'maptap' ? STATES[a.v] ?? a.v : a.v}”`;
  return `${icon} Last one: ${said}`;
}

// ---------- question building ----------
const levels = (d: Settings['difficulty']): Level[] => d === 'mixed' ? ['easy', 'medium', 'hard'] : [d];
export function buildQuestions(room: Room, id: SubjectId, students: Student[], rand: Rand): Question[] {
  const setting = room.settings.subjects.find(s => s.id === id)!;
  const { difficulty } = room.settings;
  const count = id === 'math' && room.settings.mathStyle === 'speed' && setting.pace === 'own' ? 100 : setting.count;
  if (id === 'math') {
    const low = difficulty === 'hard' ? 6 : 1; const high = difficulty === 'easy' ? 9 : 12;
    const facts: [number, number][] = [];
    for (let a = low; a <= high; a++) for (let b = low; b <= high; b++) if (difficulty === 'easy' || (a > 1 && b > 1) || (a === 1) !== (b === 1) && rand() < 0.15) facts.push([a, b]);
    const deck: [number, number][] = [];
    while (deck.length < count) deck.push(...shuffle(facts, rand));
    const custom = shuffle(room.customMath, rand).slice(0, count);
    const questions = [...custom.map(c => ({ prompt: c.prompt, answer: c.answer, points: 1 })), ...deck.slice(0, count - custom.length).map(([a, b]) => ({ prompt: `${a} × ${b}`, answer: String(a * b), points: 1 }))];
    return shuffle(questions, rand).map((q, i) => ({ ...q, id: `m${i}`, kind: 'number' }));
  }
  if (id === 'geography') return shuffle(Object.keys(STATES), rand).slice(0, count).map((state, i) => {
    const tap = room.settings.geoStyle === 'tap' || (room.settings.geoStyle === 'mix' && i % 2 === 1);
    return { id: `g${i}`, kind: tap ? 'maptap' : 'map', prompt: tap ? `Tap ${STATES[state]}` : 'Name this state', points: 1, answer: state, ...(tap ? {} : { art: state }) };
  });
  if (id === 'spelling') {
    const banks = levels(difficulty).map(l => shuffle(SPELLING[l], rand));
    const mixed: SpellWord[] = [];
    for (let i = 0; i < 40; i++) for (const bank of banks) if (bank[i]) mixed.push(bank[i]);
    const picked = [...room.customWords, ...mixed.filter(w => !room.customWords.some(c => spellKey(c.word) === spellKey(w.word)))].slice(0, count);
    return picked.map((word, i) => ({ id: `s${i}`, kind: 'spell', prompt: 'Listen, then spell the word', points: 1, answer: word.word, word,
      hint: [word.definition, word.sentence && `“${word.sentence.replaceAll('~', '_____')}”`].filter(Boolean).join(' · ') }));
  }
  if (id === 'science') {
    const fills: Question[] = FILL_TASKS.map(t => ({ id: t.id, kind: 'fill', prompt: t.prompt, art: t.art, slots: t.slots, points: t.slots.length, answer: '', solution: t.answers, bank: shuffle([...Object.values(t.answers), ...t.decoys], rand) }));
    const clouds: Question[] = shuffle(CLOUDS, rand).map(c => ({ ...c, kind: 'text', points: 1 }));
    // Alternate clouds and big diagrams so a shortened test still touches every topic.
    const core = [clouds[0], fills[0], clouds[1], fills[1], clouds[2], fills[2], clouds[3]];
    const extra: Question[] = shuffle(SCIENCE_BANK, rand).map(c => ({ ...c, kind: 'text', points: 1 }));
    return [...core, ...extra].slice(0, count);
  }
  return buildGuess(students, count, rand);
}
export function buildGuess(students: Student[], count: number, rand: Rand): Question[] {
  if (students.length < 3) return [];
  const byStudent = shuffle(students.filter(s => s.consent), rand).map(s => shuffle(PROFILE_FIELDS, rand).flatMap(field => {
    const value = s.profile[field.key]?.trim(); const key = normalize(value ?? '');
    if (!value || !key) return [];
    // Compare with everyone, consenting or not: a shared answer has no single right person.
    const clash = students.some(o => o.id !== s.id && o.profile[field.key] && (() => { const other = normalize(o.profile[field.key]!); return other === key || distance(other, key) <= slack(Math.min(key.length, other.length)); })());
    if (clash) return [];
    const others = shuffle(students.filter(o => o.id !== s.id), rand).slice(0, 11);
    return [{ kind: 'guess' as const, prompt: `${field.ask} “${value}”?`, points: 1, answer: s.id, choices: shuffle([s, ...others], rand).map(o => o.id) }];
  }));
  const out: Omit<Question, 'id'>[] = [];
  for (let i = 0; i < PROFILE_FIELDS.length; i++) for (const list of byStudent) if (list[i]) out.push(list[i]);
  return out.slice(0, count).map((q, i) => ({ ...q, id: `w${i}` }));
}

// ---------- flow ----------
export const currentRun = (room: Room): Run | null => room.plan[room.step] ?? null;
const currentQuestion = (room: Room): Question | null => { const run = currentRun(room); return run && run.pace === 'together' ? run.questions[run.qi] ?? null : null; };
const setClock = (room: Room, seconds: number | null, now: number) => { room.deadline = seconds === null ? null : now + seconds * 1000; room.paused = false; room.pausedLeft = null; };
export const questionSeconds = (run: Run, q: Question) => q.kind === 'fill' ? Math.max(60, Math.round(run.seconds * 3)) : run.seconds;

function openSubject(room: Room, students: Student[], now: number, rand: Rand) {
  for (room.step++; room.step < room.plan.length; room.step++) {
    const run = room.plan[room.step];
    run.questions = buildQuestions(room, run.id, students, rand);
    if (!run.questions.length) { run.done = true; run.skipped = true; continue; }
    if (run.id === 'spelling' && room.readerId && !students.some(s => s.id === room.readerId)) room.readerId = null;
    for (const s of students) enroll(room, s);
    room.phase = 'intro'; setClock(room, room.settings.auto ? 10 : null, now); return;
  }
  room.step = room.plan.length - 1; room.phase = 'final'; setClock(room, null, now);
}
function enroll(room: Room, s: Student) {
  const run = currentRun(room);
  if (!run || run.done || s.work[run.id]) return;
  s.work[run.id] = { a: {}, from: run.pace === 'together' ? (room.phase === 'reveal' ? run.qi + 1 : run.qi) : 0, ...(run.id === 'spelling' && room.readerId === s.id ? { exempt: true } : {}) };
}
function closeSubject(room: Room, now: number) { currentRun(room)!.done = true; room.phase = 'results'; setClock(room, null, now); }

export function startDay(room: Room, students: Student[], now: number, rand: Rand) {
  if (!students.length) throw Error('Wait for at least one student to join.');
  const chosen = room.settings.subjects.filter(s => s.on);
  if (!chosen.length) throw Error('Pick at least one subject.');
  for (const s of students) s.work = {};
  room.plan = chosen.map(s => ({ id: s.id, pace: s.pace, seconds: s.seconds, questions: [], qi: 0, done: false, ...(s.id === 'math' && s.pace === 'own' && room.settings.mathStyle === 'speed' ? { speed: true } : {}) }));
  for (const run of room.plan) if (run.speed) run.seconds = 60;
  room.step = -1; openSubject(room, students, now, rand);
}
/** The single "move things along" step, used by the teacher, the clock and the everyone-is-done check. */
export function advance(room: Room, students: Student[], now: number, rand: Rand) {
  const run = currentRun(room);
  if (!run || room.phase === 'lobby' || room.phase === 'final') throw Error('Nothing to advance.');
  const ask = () => { room.phase = 'question'; room.sayNonce++; setClock(room, questionSeconds(run, run.questions[run.qi]), now); };
  if (room.phase === 'intro') { if (run.pace === 'own') { room.phase = 'exam'; setClock(room, run.seconds, now); } else ask(); }
  else if (room.phase === 'exam') closeSubject(room, now);
  else if (room.phase === 'question') { room.phase = 'reveal'; setClock(room, room.settings.auto ? (run.questions[run.qi].kind === 'fill' ? 16 : 9) : null, now); }
  else if (room.phase === 'reveal') { if (run.qi + 1 < run.questions.length) { run.qi++; ask(); } else closeSubject(room, now); }
  else if (room.phase === 'results') openSubject(room, students, now, rand);
}
export function endDay(room: Room, now: number) {
  if (room.phase === 'lobby') throw Error('School has not started.');
  const run = currentRun(room);
  if (run && !run.done) {
    // Only count what was actually asked.
    if (room.phase === 'intro') run.questions = [];
    else if (run.pace === 'together') run.questions = run.questions.slice(0, run.qi + 1);
    run.done = true; if (!run.questions.length) run.skipped = true;
  }
  room.phase = 'final'; setClock(room, null, now);
}
export function togglePause(room: Room, now: number) {
  if (room.paused) { room.deadline = room.pausedLeft === null ? null : now + room.pausedLeft; room.paused = false; room.pausedLeft = null; }
  else {
    if (['lobby', 'results', 'final'].includes(room.phase)) throw Error('Nothing to pause right now.');
    room.pausedLeft = room.deadline === null ? null : Math.max(0, room.deadline - now); room.deadline = null; room.paused = true;
  }
}
const canAnswer = (run: Run, q: Question, s: Student) => !s.work[run.id]?.exempt && !(q.kind === 'guess' && q.answer === s.id);

export function submit(room: Room, student: Student, qid: string, value: unknown, now: number) {
  const run = currentRun(room);
  if (!run || !(room.phase === 'exam' || room.phase === 'question')) throw Error('Pencils down! That question is closed.');
  if (room.paused) throw Error('Class is paused.');
  const q = room.phase === 'exam' ? run.questions.find(x => x.id === qid) : currentQuestion(room)?.id === qid ? currentQuestion(room) : null;
  if (!q) throw Error('That question is closed.');
  if (!canAnswer(run, q, student)) throw Error(q.kind === 'guess' ? 'This one is about you. Act natural.' : 'The word reader sits this one out.');
  enroll(room, student);
  const work = student.work[run.id]!;
  if (work.a[qid]) return; // first answer stands; a resend after reconnecting is harmless
  let v: AnswerValue;
  if (q.kind === 'fill') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid answer.');
    v = {};
    for (const slot of q.slots!) { const pick = (value as Record<string, unknown>)[slot.key]; if (typeof pick === 'string' && q.bank!.includes(pick)) v[slot.key] = pick; }
  } else { v = text(value, 80); if (!v) throw Error('Write an answer first.'); }
  const total = (room.phase === 'exam' ? run.seconds : questionSeconds(run, q)) * 1000;
  work.a[qid] = { v, s: grade(q, v), ms: Math.min(total, Math.max(0, total - ((room.deadline ?? now) - now))) };
}
/** True when nobody still in the room has anything left to do. */
export function everyoneDone(room: Room, students: Student[], isActive: (id: string) => boolean): boolean {
  const run = currentRun(room);
  if (!run || room.paused || !(room.phase === 'exam' || room.phase === 'question')) return false;
  const active = students.filter(s => isActive(s.id));
  if (!active.length) return false;
  if (room.phase === 'exam') return active.every(s => Object.keys(s.work[run.id]?.a ?? {}).length >= run.questions.length);
  const q = run.questions[run.qi]; const able = active.filter(s => canAnswer(run, q, s));
  return able.length > 0 && able.every(s => s.work[run.id]?.a[q.id]);
}
export function overrideAnswer(room: Room, student: Student, subject: SubjectId, qid: string, correct: boolean) {
  const run = room.plan.find(r => r.id === subject); const answer = student.work[subject]?.a[qid];
  const visible = run && (run.done || (room.phase === 'reveal' && run === currentRun(room) && run.questions[run.qi]?.id === qid));
  if (!run || !answer || !visible) throw Error('That answer cannot be changed.');
  answer.s = correct ? 1 : 0; answer.fixed = true;
}

// ---------- validation ----------
const clamp = (value: unknown, low: number, high: number, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? Math.min(high, Math.max(low, Math.round(value))) : fallback;
const pick = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => options.includes(value as T) ? value as T : fallback;
export function cleanSettings(raw: unknown): Settings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Settings, unknown>>; const base = defaultSettings();
  const rows = Array.isArray(input.subjects) ? input.subjects as Partial<SubjectSetting>[] : [];
  const seen = new Set<SubjectId>(); const subjects: SubjectSetting[] = [];
  for (const row of [...rows, ...base.subjects.map(s => ({ ...s, on: rows.length ? false : s.on }))]) {
    const info = SUBJECTS.find(s => s.id === row?.id); if (!info || seen.has(info.id)) continue; seen.add(info.id);
    const pace: Pace = info.togetherOnly ? 'together' : pick(row.pace, ['together', 'own'], 'together'); const count = clamp(row.count, 1, info.max, 10);
    subjects.push({ id: info.id, on: row.on === true, count, pace, seconds: pace === 'own' ? clamp(row.seconds, 30, 1800, defaultSeconds(info.id, pace, count)) : clamp(row.seconds, 5, 180, defaultSeconds(info.id, pace, count)) });
  }
  return { mode: pick(input.mode, ['quick', 'day', 'finals', 'custom'], 'custom'), difficulty: pick(input.difficulty, ['easy', 'medium', 'hard', 'mixed'], 'mixed'), christmas: input.christmas === true, auto: input.auto !== false,
    geoStyle: pick(input.geoStyle, ['type', 'tap', 'mix'], 'type'), mathStyle: pick(input.mathStyle, ['test', 'speed'], 'test'), subjects };
}
/** One per line: word | definition | sentence. Only the word is required. */
export function parseWords(raw: unknown): SpellWord[] {
  return String(raw ?? '').slice(0, 20_000).split('\n').map(line => line.split('|').map(p => p.trim())).filter(p => p[0]).slice(0, 26).map(([word, definition = '', sentence = '']) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const hide = (s: string) => s.slice(0, 200).replace(new RegExp(escaped, 'gi'), '~');
    return { word: word.slice(0, 40), definition: hide(definition).replaceAll('~', '_____'), sentence: hide(sentence) };
  });
}
/** One per line: question | numeric answer. */
export function parseMath(raw: unknown): { prompt: string; answer: string }[] {
  return String(raw ?? '').slice(0, 40_000).split('\n').filter(l => l.trim()).slice(0, 100).map((line, i) => {
    const cut = line.lastIndexOf('|'); const answer = line.slice(cut + 1).replace(/[$,\s]/g, '');
    if (cut < 1 || answer === '' || !Number.isFinite(Number(answer))) throw Error(`Math question ${i + 1} needs to look like: question | number`);
    return { prompt: line.slice(0, cut).trim().slice(0, 400), answer };
  });
}
export function cleanProfile(raw: Record<string, unknown>) {
  const profile: Profile = {}; const given = (raw.profile && typeof raw.profile === 'object' ? raw.profile : {}) as Record<string, unknown>;
  for (const { key } of PROFILE_FIELDS) { const value = text(given[key], 80); if (value) profile[key] = value; }
  return { name: text(raw.name, 24), avatar: text(raw.avatar, 8) || '🙂', age: text(raw.age, 3).replace(/\D/g, ''), consent: raw.consent === true, profile };
}

// ---------- grades ----------
export interface Score { pct: number; right: number; total: number; time: number; answered: number }
export function scoreSubject(run: Run, s: Student): Score | null {
  const work = s.work[run.id];
  if (!work || work.exempt || run.skipped) return null;
  const asked = run.questions.filter((q, i) => i >= work.from && canAnswer(run, q, s));
  if (!asked.length) return null;
  const answers = asked.map(q => work.a[q.id]);
  const right = asked.reduce((sum, q, i) => sum + (answers[i]?.s ?? 0) * q.points, 0);
  const answered = answers.filter(Boolean).length;
  // Speed rounds never expect all 100: twenty correct is full marks, and wrong guesses past that hurt.
  const total = run.speed ? Math.max(20, answered) : asked.reduce((sum, q) => sum + q.points, 0);
  const time = run.pace === 'own' ? (answered === asked.length ? Math.max(...answers.map(a => a!.ms)) : run.seconds * 1000) : asked.reduce((sum, q, i) => sum + (answers[i]?.ms ?? questionSeconds(run, q) * 1000), 0);
  return { pct: Math.round(right / total * 1000) / 10, right: Math.round(right * 10) / 10, total, time, answered };
}
export function letter(pct: number): string {
  return pct >= 97 ? 'A+' : pct >= 93 ? 'A' : pct >= 90 ? 'A−' : pct >= 87 ? 'B+' : pct >= 83 ? 'B' : pct >= 80 ? 'B−' : pct >= 77 ? 'C+' : pct >= 73 ? 'C' : pct >= 70 ? 'C−' : pct >= 67 ? 'D+' : pct >= 63 ? 'D' : pct >= 60 ? 'D−' : 'F';
}
export interface Card { id: string; grades: { subject: SubjectId; pct: number | null; letter: string; right: number; total: number }[]; overall: number | null; letter: string; rank: number | null; time: number; guess: { right: number; total: number } | null; awards: string[]; comment: string }
export const AWARDS: Record<string, string> = {
  valedictorian: '🏆 Class Valedictorian', math: '🧮 Mathematics Master', geography: '🌎 Geography Genius', spelling: '🐝 Spelling Champion', science: '🔬 Science Superstar',
  fast: '⚡ Fastest Thinker', clown: '🤡 Class Clown', pet: '🍎 Teacher’s Pet', family: '🕵️ Family Expert', improved: '🌟 Most Improved', summer: '📚 Needs Summer School', tardy: '⏰ Tardy Slip',
};
export function reportCards(room: Room, students: Student[]): Card[] {
  const runs = room.plan.filter(r => r.done && !r.skipped); const academic = runs.filter(r => ACADEMIC.includes(r.id)); const guessRun = runs.find(r => r.id === 'guess');
  const rows = students.map(s => {
    const scores = academic.map(run => ({ run, score: scoreSubject(run, s) })); const taken = scores.filter(x => x.score);
    const overall = taken.length ? Math.round(taken.reduce((sum, x) => sum + x.score!.pct, 0) / taken.length * 100) / 100 : null;
    const full = scores.every(x => x.score || s.work[x.run.id]?.exempt) && overall !== null;
    // Average share of the clock used, so excused subjects don't look like speed.
    const time = taken.length ? taken.reduce((sum, x) => sum + x.score!.time / (x.run.pace === 'own' ? x.run.seconds * 1000 : x.run.questions.reduce((t, q) => t + questionSeconds(x.run, q) * 1000, 0)), 0) / taken.length : 0;
    let wrong = 0; let answered = 0;
    for (const { run } of taken) for (const a of Object.values(s.work[run.id]!.a)) { answered++; if (a.s < 0.5) wrong++; }
    return { s, scores, taken, overall, full, time, wrong, answered, guess: guessRun ? scoreSubject(guessRun, s) : null };
  });
  const better = (a: (typeof rows)[number], b: (typeof rows)[number]) => b.overall! - a.overall! || a.time - b.time;
  const ranked = rows.filter(r => r.full).sort(better);
  const ranks = new Map<string, number>();
  ranked.forEach((r, i) => ranks.set(r.s.id, i > 0 && better(ranked[i - 1], r) === 0 ? ranks.get(ranked[i - 1].s.id)! : i + 1));
  const awards = new Map<string, string[]>(students.map(s => [s.id, []]));
  const give = (id: string | undefined, award: string) => { if (id) awards.get(id)!.push(award); };
  const best = <T,>(list: T[], value: (x: T) => number, tie: (x: T) => number = () => 0): T | undefined => [...list].sort((a, b) => value(b) - value(a) || tie(a) - tie(b))[0];
  for (const r of ranked) if (ranks.get(r.s.id) === 1 && r.overall! > 0) give(r.s.id, 'valedictorian');
  for (const run of academic) { const top = best(rows.map(r => ({ id: r.s.id, score: scoreSubject(run, r.s) })).filter(x => x.score && x.score.pct > 0), x => x.score!.pct, x => x.score!.time); give(top?.id, run.id); }
  if (students.length > 2 && academic.length) {
    give(best(rows.filter(r => (r.overall ?? 0) >= 50), r => -r.time)?.s.id, 'fast');
    give(best(rows.filter(r => r.wrong > 1), r => r.wrong)?.s.id, 'clown');
    const last = ranked.at(-1); if (last && last.overall! < 80 && ranks.get(last.s.id) !== 1) give(last.s.id, 'summer');
    give(best(rows.filter(r => r.taken.length > 1 && r.taken.at(-1)!.score!.pct > r.taken[0].score!.pct + 5), r => r.taken.at(-1)!.score!.pct - r.taken[0].score!.pct)?.s.id, 'improved');
    // The pet: turned in the most work without already winning something.
    give(best(rows.filter(r => r.answered > 0 && !awards.get(r.s.id)!.length), r => r.answered, r => -(r.overall ?? 0))?.s.id, 'pet');
  }
  const expert = best(rows.filter(r => r.guess && r.guess.right > 0), r => r.guess!.pct, r => r.guess!.time); give(expert?.s.id, 'family');
  for (const r of rows) if (!r.full && r.overall !== null) give(r.s.id, 'tardy');
  return rows.map(r => {
    const h = hash(r.s.id); const from = (list: string[], salt: number) => list[(h >>> salt) % list.length];
    const weak = [...r.taken].sort((a, b) => a.score!.pct - b.score!.pct)[0];
    const comment = r.overall === null ? 'Absent all day. We will be calling home.' : [from(COMMENTS.find(c => r.overall! >= c.min)!.lines, 0), weak && weak.score!.pct < 75 ? from(WEAK_LINES[weak.run.id], 5) : ''].filter(Boolean).join(' ');
    return { id: r.s.id, overall: r.overall, letter: r.overall === null ? '—' : letter(r.overall), rank: ranks.get(r.s.id) ?? null, time: r.time, awards: awards.get(r.s.id)!, comment,
      guess: r.guess && { right: r.guess.right, total: r.guess.total },
      grades: r.scores.map(({ run, score }) => ({ subject: run.id, pct: score?.pct ?? null, letter: score ? letter(score.pct) : r.s.work[run.id]?.exempt ? 'Excused' : 'Absent', right: score?.right ?? 0, total: score?.total ?? 0 })) };
  }).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999) || (b.overall ?? -1) - (a.overall ?? -1));
}

// ---------- projection ----------
const publicQuestion = (q: Question) => ({ id: q.id, kind: q.kind, prompt: q.prompt, points: q.points, art: q.art, slots: q.slots, bank: q.bank, choices: q.choices, hint: q.hint });
export type PublicQuestion = ReturnType<typeof publicQuestion>;
const solution = (q: Question) => ({ answer: q.kind === 'map' || q.kind === 'maptap' ? STATES[q.answer] : q.answer, state: q.kind === 'map' || q.kind === 'maptap' ? q.answer : undefined, fill: q.solution, fact: q.fact });
const shown = (q: Question, v: AnswerValue): string => typeof v !== 'string' ? '' : q.kind === 'maptap' ? STATES[v] ?? v : v;

export function project(room: Room, students: Student[], viewer: Viewer, connected: (id: string) => boolean, now: number) {
  const run = currentRun(room); const me = viewer.role === 'student' ? students.find(s => s.id === viewer.id) : undefined;
  const control = viewer.role === 'teacher' || (viewer.role === 'student' && (!!viewer.host || room.deputyId === viewer.id));
  const host = viewer.role === 'teacher' || (viewer.role === 'student' && !!viewer.host);
  const q = currentQuestion(room); const live = room.phase === 'question' || room.phase === 'reveal';
  const work = run && me?.work[run.id];
  const reading = room.phase === 'question' && q?.kind === 'spell';
  const say = reading && (room.readerId ? viewer.role === 'student' && viewer.id === room.readerId : viewer.role === 'teacher' || (viewer.role === 'student' && !!viewer.speaker))
    ? { word: q!.word!.word, definition: q!.word!.definition, sentence: q!.word!.sentence.replaceAll('~', q!.word!.word), nonce: room.sayNonce, aloud: !room.readerId } : undefined;
  const everyone = viewer.role !== 'student';
  const showResults = run && room.phase === 'results';
  const reviewable = host && run ? (room.phase === 'reveal' && q ? [q] : showResults ? run.questions : []).filter(x => ['text', 'map', 'spell', 'number'].includes(x.kind)) : [];
  return {
    code: room.code, phase: room.phase, paused: room.paused, pausedLeft: room.pausedLeft, deadline: room.deadline, now, locked: room.locked, settings: room.settings,
    customWords: room.customWords.length, customMath: room.customMath.length, deputyId: room.deputyId, readerId: room.readerId, control, host,
    plan: room.plan.map(r => ({ id: r.id, pace: r.pace, done: r.done, skipped: !!r.skipped, seconds: r.seconds, total: r.questions.length, speed: !!r.speed })), step: room.step, qi: run?.qi ?? 0,
    students: students.map(s => ({ id: s.id, name: s.name, avatar: s.avatar, photo: s.photo, connected: connected(s.id), filled: Object.keys(s.profile).length,
      done: run ? (room.phase === 'exam' ? Object.keys(s.work[run.id]?.a ?? {}).length : q && s.work[run.id]?.a[q.id] ? 1 : 0) : 0 })),
    question: live && q ? publicQuestion(q) : undefined,
    mine: live && q && me ? { answer: work?.a[q.id]?.v, score: room.phase === 'reveal' ? work?.a[q.id]?.s ?? 0 : undefined, sitOut: !canAnswer(run!, q, me) } : undefined,
    say,
    exam: room.phase === 'exam' && me && run ? {
      questions: shuffle(run.questions, seeded(hash(me.id + run.id))).map(publicQuestion),
      answers: Object.fromEntries(Object.entries(work?.a ?? {}).map(([id, a]) => [id, { s: a.s, v: a.v }])),
    } : undefined,
    reveal: room.phase === 'reveal' && q ? { ...solution(q), results: students.filter(s => s.work[run!.id]?.a[q.id]).map(s => { const a = s.work[run!.id]!.a[q.id]; return { id: s.id, text: shown(q, a.v), s: a.s, ms: a.ms }; }).sort((a, b) => b.s - a.s || a.ms - b.ms) } : undefined,
    results: showResults ? {
      standings: students.map(s => ({ id: s.id, score: scoreSubject(run, s) })).filter(x => x.score).map(x => ({ id: x.id, ...x.score! })).sort((a, b) => b.pct - a.pct || a.time - b.time),
      overall: reportCards(room, students).filter(c => c.overall !== null).map(c => ({ id: c.id, overall: c.overall! })).sort((a, b) => b.overall - a.overall),
      key: run.questions.map(x => ({ id: x.id, kind: x.kind, prompt: x.prompt, ...solution(x), missed: everyone ? students.filter(s => s.work[run.id] && !s.work[run.id]!.exempt && (s.work[run.id]!.a[x.id]?.s ?? 0) < 1).length : 0, mine: me && work ? { text: work.a[x.id] ? shown(x, work.a[x.id].v) : null, s: work.a[x.id]?.s ?? 0 } : undefined })),
    } : undefined,
    review: reviewable.length ? reviewable.flatMap(x => students.flatMap(s => { const a = s.work[run!.id]?.a[x.id]; return a && (a.s < 1 || a.fixed) ? [{ student: s.id, subject: run!.id, q: x.id, text: shown(x, a.v), answer: solution(x).answer, correct: a.s === 1 }] : []; })).slice(0, 300) : undefined,
    cards: room.phase === 'final' ? reportCards(room, students) : undefined,
    me: me ? { id: me.id, name: me.name, avatar: me.avatar, photo: me.photo, age: me.age, consent: me.consent, profile: me.profile } : undefined,
  };
}
export type View = ReturnType<typeof project>;
