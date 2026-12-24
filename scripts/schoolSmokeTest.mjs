/** Real-Worker check: 32 phones, a teacher and a TV play a whole school day. node scripts/schoolSmokeTest.mjs [base] [students] */
import assert from 'node:assert/strict';
const base = process.argv[2] ?? 'http://localhost:8787'; const SIZE = Number(process.argv[3] ?? 32); const JITTER = Number(process.env.JITTER ?? 0); const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (check, label, ms = 8000) => { const end = Date.now() + ms; for (;;) { const v = check(); if (v) return v; if (Date.now() > end) throw Error(`Timed out: ${label} ${globalThis.debug?.() ?? ''}`); await sleep(20); } };
const open = async () => { const r = await fetch(`${base}/api/school/rooms`, { method: 'POST' }); assert.equal(r.status, 201); return r.json(); };
function client(code, hello) {
  const c = { view: null, messages: [], errors: [], closed: false, send: m => c.ws.send(JSON.stringify(m)) };
  c.ws = new WebSocket(`${base.replace('http', 'ws')}/ws/school/${code}`); c.ws.onopen = () => c.send({ type: 'hello', ...hello }); c.ws.onclose = () => { c.closed = true; };
  // JITTER=ms delays every delivery by a random amount, in order, so no check can lean on two screens updating together.
  let line = Promise.resolve(); c.ws.onmessage = e => { if (!JITTER) return take(e); line = line.then(() => sleep(Math.random() * JITTER)).then(() => take(e)); };
  const take = e => { const m = JSON.parse(e.data); c.messages.push(m.type); if (m.type === 'state') c.view = m.view; else if (m.type === 'you') c.you = m; else if (m.type === 'error') c.errors.push(m.message); };
  return c;
}
const JPEG = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20000, 7)]).toString('base64');
const { code, hostKey } = await open(); const other = await open(); assert.notEqual(code, other.code);
const teacher = client(code, { role: 'teacher', hostKey }), tv = client(code, { role: 'tv' }), outsider = client(other.code, { role: 'tv' }), imposter = client(code, { role: 'teacher', hostKey: other.hostKey });
await until(() => teacher.view && tv.view && outsider.view && imposter.errors.length, 'screens'); assert.equal(imposter.view, null);
const data = i => ({ name: `Kid ${i}`, avatar: '😎', consent: i !== 5, profile: { food: `Dish number ${i * 1111}`, animal: 'Dog', dream: `Visit planet ${i * 7919}` } });
const kids = Array.from({ length: SIZE }, (_, i) => client(code, { role: 'student', data: data(i), ...(i < 8 ? { photo: JPEG } : {}) }));
await until(() => kids.every(k => k.you && k.view) && teacher.view.students.length === SIZE, 'enrollment');
const dupe = client(code, { role: 'student', data: data(1) }); await until(() => dupe.errors.length, 'duplicate name');
const photo = teacher.view.students.find(s => s.photo).photo; const got = await fetch(`${base}/api/school/rooms/${code}/photo/${photo}`); assert.equal(got.status, 200); assert.equal((await got.arrayBuffer()).byteLength, 20004); assert.equal((await fetch(`${base}/api/school/rooms/${other.code}/photo/${photo}`)).status, 404); assert.equal(outsider.view.students.length, 0);
tv.send({ type: 'start' }); kids[0].send({ type: 'start' }); await until(() => tv.errors.length && kids[0].errors.length, 'only the teacher starts');
globalThis.debug = () => JSON.stringify({ phase: teacher.view.phase, errors: [...new Set(kids.flatMap(k => k.errors))], teacher: teacher.errors, three: kids[3].view?.exam && Object.keys(kids[3].view.exam.answers).length, state: kids[3].ws.readyState });
console.log(`PASS: ${SIZE} students, photos, duplicate names, permissions and room isolation`);

const pace = (id, count, p, seconds) => ({ id, on: true, count, pace: p, seconds });
teacher.send({ type: 'content', words: 'gratuity | A tip for service | Leave a gratuity.', math: 'Tasha cuts 3 pies into 8 slices each. How many slices? | 24' }); await until(() => teacher.view.customMath === 1 && teacher.view.customWords === 1, 'custom content');
teacher.send({ type: 'settings', settings: { mode: 'custom', difficulty: 'mixed', auto: false, geoStyle: 'mix', mathStyle: 'test', christmas: true, subjects: [pace('math', 20, 'own', 120), pace('geography', 6, 'together', 30), pace('spelling', 3, 'together', 30), pace('science', 7, 'own', 300), pace('guess', 4, 'together', 30)] } });
await until(() => teacher.view.settings.christmas, 'settings'); teacher.send({ type: 'start' }); await until(() => kids.every(k => k.view.phase === 'intro'), 'intro');
const next = () => teacher.send({ type: 'next', at: `${teacher.view.step}:${teacher.view.phase}:${teacher.view.qi}` });
const everyone = (phase, qi, label = phase) => until(() => [teacher, tv, ...kids].every(c => c.view.phase === phase && (qi === undefined || c.view.qi === qi)), label);
const math = q => { const m = q.prompt.match(/^(\d+) × (\d+)$/); return m ? String(m[1] * m[2]) : '24'; }; const lags = [];
next(); await until(() => kids.every(k => k.view.exam), 'math exam');
// Everyone hammers at once; phone 3 drops out halfway and comes back with its work intact.
const sit = async (k, i, answer) => { for (const q of k.view.exam.questions) { if (k.closed || k.view.phase !== 'exam') return; if (q.id in k.view.exam.answers) continue; const at = Date.now(); k.send({ type: 'answer', q: q.id, value: answer(q, i) }); await until(() => k.closed || !k.view.exam || q.id in k.view.exam.answers, 'ack'); lags.push(Date.now() - at); if (i === 3 && !k.back && Object.keys(k.view.exam.answers).length === 10) { k.ws.close(); return; } } };
const mathAnswer = (q, i) => Number(q.id.slice(1)) < 20 - i % 6 ? math(q) : '1'; const run = Promise.all(kids.map((k, i) => sit(k, i, mathAnswer))); await until(() => kids[3].closed, 'drop'); const { id, token } = kids[3].you; const thief = client(code, { role: 'student', id, token: 'wrong' }); await until(() => thief.messages.includes('enroll'), 'bad token');
kids[3] = client(code, { role: 'student', id, token }); kids[3].back = true; await until(() => kids[3].view?.exam, 'reconnect'); assert.equal(Object.keys(kids[3].view.exam.answers).length, 10); await sit(kids[3], 3, mathAnswer); await run;
await everyone('results', undefined, 'exam ends once everyone finishes'); const m = teacher.view.results.standings; assert.equal(m.length, SIZE); assert.equal(m[0].pct, 100); assert.equal(m.find(s => s.id === kids[5].you.id).pct, 75);
lags.sort((a, b) => a - b); console.log(`PASS: ${SIZE} simultaneous exams, reconnect mid-test. Answer round trip p50 ${lags[lags.length >> 1]}ms, p95 ${lags[Math.floor(lags.length * 0.95)]}ms`);

const names = { ...(await import('../src/school/content.ts')).STATES }; const byName = Object.fromEntries(Object.entries(names).map(([a, b]) => [b, a]));
next(); await everyone('intro', undefined, 'geo intro'); next();
for (let i = 0; i < 6; i++) { await everyone('question', i, `geo ${i}`); const q = tv.view.question; assert.ok(!JSON.stringify(tv.view).includes('"reveal":{')); for (const k of kids) k.send({ type: 'answer', q: q.id, value: q.kind === 'map' ? names[q.art] : byName[q.prompt.slice(4)] }); await everyone('reveal', i, 'auto reveal'); assert.equal(tv.view.reveal.results.filter(r => r.s === 1).length, SIZE); next(); }
await everyone('results', undefined, 'geo results'); console.log('PASS: together mode reveals as soon as everyone answers');
next(); await everyone('intro', undefined, 'spelling intro'); next();
for (let i = 0; i < 3; i++) { await everyone('question', i, 'word'); await until(() => teacher.view.say, 'say'); const word = teacher.view.say.word; if (i === 0) { assert.equal(word, 'gratuity'); teacher.send({ type: 'pause' }); await until(() => kids[0].view.paused, 'pause'); teacher.send({ type: 'pause' }); await until(() => !kids[0].view.paused, 'resume'); }
  for (const c of [tv, ...kids]) assert.ok(!JSON.stringify(c.view).toLowerCase().includes(`"${word.toLowerCase()}"`), 'word stays secret'); kids.forEach((k, n) => k.send({ type: 'answer', q: k.view.question.id, value: n ? word : 'oops' })); await everyone('reveal', i, 'spelling reveal');
  if (i === 0) { teacher.send({ type: 'override', student: kids[0].you.id, subject: 'spelling', q: teacher.view.question.id, correct: true }); await until(() => tv.view.reveal.results.every(r => r.s === 1), 'override'); } next(); }
await everyone('results', undefined, 'spelling results'); assert.equal(teacher.view.results.standings.find(s => s.id === kids[0].you.id).pct, 33.3); console.log('PASS: spelling words reach only the teacher device; pause and override work');
next(); await everyone('intro', undefined, 'science intro'); next(); await until(() => kids.every(k => k.view.exam), 'science'); const { FILL_TASKS, CLOUDS } = await import('../src/school/content.ts');
await Promise.all(kids.map((k, i) => sit(k, i, q => q.kind === 'fill' ? FILL_TASKS.find(f => f.id === q.id).answers : CLOUDS.find(c => c.id === q.id).answer))); await everyone('results', undefined, 'science results'); assert.equal(teacher.view.results.standings[SIZE - 1].pct, 100);
next(); await everyone('intro', undefined, 'guess intro'); next();
for (let i = 0; i < 4; i++) { await everyone('question', i, 'guess'); assert.ok(!tv.view.question.prompt.includes('5555')); const quoted = tv.view.question.prompt; for (const k of kids) if (!k.view.mine.sitOut) k.send({ type: 'answer', q: k.view.question.id, value: k.view.question.choices[0] }); await everyone('reveal', i, 'guess reveal'); assert.ok(tv.view.students.some(s => s.id === tv.view.reveal.answer), quoted); next(); }
await everyone('results', undefined, 'guess results'); next(); await until(() => [teacher, tv, ...kids].every(c => c.view.cards), 'report cards'); const cards = tv.view.cards; assert.equal(cards.length, SIZE); assert.equal(cards[0].rank, 1); assert.equal(cards[0].grades.length, 4); assert.ok(cards[0].overall >= cards.at(-1).overall); assert.ok(cards.every(c => c.comment)); assert.ok(cards.some(c => c.awards.includes('valedictorian')) && cards.some(c => c.awards.includes('summer') || c.overall > 80)); console.log('PASS: science, Guess the Classmate and report cards');
teacher.send({ type: 'remove', student: kids[1].you.id }); await until(() => kids[1].messages.includes('removed'), 'remove'); teacher.send({ type: 'lobby' }); await until(() => tv.view.phase === 'lobby' && tv.view.students.length === SIZE - 1, 'rematch');
teacher.send({ type: 'erase' }); await until(() => kids[0].messages.includes('gone'), 'erase'); assert.equal((await (await fetch(`${base}/api/school/rooms/${code}`)).json()).exists, false); assert.equal((await fetch(`${base}/api/school/rooms/${code}/photo/${photo}`)).status, 404); console.log('PASS: remove, new school day, erase deletes photos');
process.exit(0);
